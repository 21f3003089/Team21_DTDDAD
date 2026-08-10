"""Provider-neutral machinery.

`AIProvider` is the interface the app depends on. `JsonFeatureProvider` builds
on it with everything that is genuinely provider-independent — the nine feature
prompts, the retry/budget loop, JSON extraction and logging — so a concrete
provider only implements transport in `_request_text`.
"""

import json
import logging
import re
import time
from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import Any, TypeVar

import httpx
from pydantic import BaseModel, ValidationError

from app.models import (
    ContentContext,
    CreatorContext,
    DirectionSet,
    GeneratedPlan,
    GoalSuggestionInput,
    GoalSuggestionSet,
    GoalValidation,
    IdeaAnalysis,
    PlatformPulse,
    PlanContext,
    PracticeFeedback,
    PrePublishContext,
    PrePublishResult,
    Profile,
    RecoveryCopy,
    RecoveryCopyContext,
    RoadmapDraft,
)
from . import prompts, schemas

ResponseModel = TypeVar("ResponseModel", bound=BaseModel)
logger = logging.getLogger("app.ai")

MAX_ATTEMPTS = 3
# Retries are bounded by a wall-clock budget as well as an attempt count, so a
# slow model can never stack MAX_ATTEMPTS full timeouts onto one HTTP request.
MIN_ATTEMPT_SECONDS = 8.0
FENCE = re.compile(r"^```(?:json)?\s*|\s*```$", re.MULTILINE)

RETRY_HINT = (
    "\nYour previous response was rejected. Return exactly one complete JSON "
    "object with no Markdown, comments, or text around it. Keep every string "
    "short and never repeat a word or phrase."
)


class AIOutputError(RuntimeError):
    """Raised when a provider response cannot satisfy a feature contract."""


class EmptyCandidateError(RuntimeError):
    """The API returned HTTP 200 but no usable text.

    Providers drop the message body whenever generation stops before emitting a
    token — content filters, recitation blocks, or a token budget consumed by
    reasoning. Indexing into the response blindly raises KeyError instead.
    """


@dataclass(slots=True)
class Candidate:
    text: str
    finish_reason: str
    prompt_tokens: int = 0
    output_tokens: int = 0
    thought_tokens: int = 0

    def usage(self) -> str:
        return (
            f"finish={self.finish_reason} chars={len(self.text)} "
            f"tokens in/out/think={self.prompt_tokens}/{self.output_tokens}/{self.thought_tokens}"
        )


def first_json_object(text: str, response_model: type[ResponseModel]) -> ResponseModel | None:
    """Validate the outermost JSON object in `text`, tolerating stray prose or fences."""
    cleaned = FENCE.sub("", text).strip()
    decoder = json.JSONDecoder()
    for index, character in enumerate(cleaned):
        if character != "{":
            continue
        try:
            value, _ = decoder.raw_decode(cleaned[index:])
        except json.JSONDecodeError:
            continue
        try:
            return response_model.model_validate(value)
        except ValidationError:
            # Outermost object exists but breaks the contract; a nested one will
            # not satisfy it either, so stop rather than returning a fragment.
            return None
    return None


class AIProvider(ABC):
    name: str
    model: str
    fast_model: str

    @abstractmethod
    async def generate_roadmap(self, profile: Profile) -> RoadmapDraft: ...

    @abstractmethod
    async def suggest_goals(self, context: GoalSuggestionInput) -> GoalSuggestionSet: ...

    @abstractmethod
    async def validate_goal(self, profile: Profile) -> GoalValidation: ...

    @abstractmethod
    async def analyze_idea(self, text: str, media: dict[str, str] | None) -> IdeaAnalysis: ...

    @abstractmethod
    async def generate_content(self, context: ContentContext) -> DirectionSet: ...

    @abstractmethod
    async def generate_plan(self, context: PlanContext) -> GeneratedPlan: ...

    @abstractmethod
    async def platform_pulse(self, context: CreatorContext) -> PlatformPulse: ...

    @abstractmethod
    async def analyze_practice(self, media: dict[str, str]) -> PracticeFeedback: ...

    @abstractmethod
    async def check_content(self, context: PrePublishContext) -> PrePublishResult: ...

    @abstractmethod
    async def recovery_copy(self, context: RecoveryCopyContext) -> RecoveryCopy: ...


class JsonFeatureProvider(AIProvider):
    """Implements every feature in terms of one abstract transport call."""

    @property
    def log(self) -> logging.Logger:
        """Per-provider logger so terminal output stays attributable."""
        return logging.getLogger(f"app.ai.{self.name}")

    @abstractmethod
    async def _request_text(
        self,
        *,
        feature: str,
        model: str,
        prompt: str,
        schema: dict[str, Any],
        response_model: type[BaseModel],
        temperature: float,
        max_tokens: int,
        timeout: httpx.Timeout,
        media: dict[str, str] | None,
    ) -> Candidate:
        """Perform one provider call and return its text, or raise EmptyCandidateError."""

    async def _call_json(
        self,
        *,
        feature: str,
        model: str,
        prompt: str,
        schema: dict[str, Any],
        response_model: type[ResponseModel],
        temperature: float,
        max_tokens: int,
        budget: float,
        media: dict[str, str] | None = None,
    ) -> ResponseModel:
        """Ask `model` for JSON matching `response_model`, retrying on bad output.

        `budget` caps the total wall-clock time across all attempts.
        """
        deadline = time.monotonic() + budget
        attempted = 0
        for attempt in range(1, MAX_ATTEMPTS + 1):
            remaining = deadline - time.monotonic()
            if remaining < MIN_ATTEMPT_SECONDS:
                self.log.warning(
                    "%s | %s | %.0fs budget spent after %s attempt(s), not retrying",
                    feature,
                    model,
                    budget,
                    attempted,
                )
                break
            attempted = attempt

            try:
                candidate = await self._request_text(
                    feature=feature,
                    model=model,
                    prompt=prompt if attempt == 1 else prompt + RETRY_HINT,
                    schema=schema,
                    response_model=response_model,
                    temperature=temperature,
                    max_tokens=max_tokens,
                    timeout=httpx.Timeout(remaining, connect=10),
                    media=media,
                )
            except EmptyCandidateError as error:
                self.log.warning(
                    "%s | %s | attempt %s/%s empty response: %s",
                    feature,
                    model,
                    attempt,
                    MAX_ATTEMPTS,
                    error,
                )
                continue

            validated = first_json_object(candidate.text, response_model)
            if validated is not None:
                self.log.info(
                    "%s | %s | ok on attempt %s (%s)",
                    feature,
                    model,
                    attempt,
                    candidate.usage(),
                )
                return validated

            self.log.warning(
                "%s | %s | attempt %s/%s output failed the %s contract (%s) preview=%s",
                feature,
                model,
                attempt,
                MAX_ATTEMPTS,
                response_model.__name__,
                candidate.usage(),
                json.dumps(" ".join(candidate.text.split())[:200]),
            )

        raise AIOutputError(
            f"{model} could not produce valid {response_model.__name__} output "
            f"in {attempted} attempt(s)"
        )

    async def _generate(
        self,
        feature: str,
        prompt: str,
        schema: dict[str, Any],
        response_model: type[ResponseModel],
        media: dict[str, str] | None = None,
    ) -> ResponseModel:
        try:
            return await self._call_json(
                feature=feature,
                model=self.model,
                prompt=prompt,
                schema=schema,
                response_model=response_model,
                temperature=0.7,
                max_tokens=8192,
                budget=90.0,
                media=media,
            )
        except AIOutputError as error:
            self.log.error("%s | giving up: %s", feature, error)
            raise AIOutputError(
                "The AI response was incomplete. Please try that again."
            ) from error

    async def _generate_fast_json(
        self,
        feature: str,
        prompt: str,
        schema: dict[str, Any],
        response_model: type[ResponseModel],
        public_error: str,
    ) -> ResponseModel:
        """Small, cheap JSON calls — falls back to the main model if the fast one fails."""
        try:
            return await self._call_json(
                feature=feature,
                model=self.fast_model,
                prompt=prompt,
                schema=schema,
                response_model=response_model,
                # Small instruct models fall into repetition loops at low
                # temperature, which burns the token budget and trips content filters.
                temperature=0.7,
                max_tokens=1024,
                # Leave room for the fallback inside a sane total response time.
                budget=25.0,
            )
        except (AIOutputError, httpx.HTTPStatusError) as fast_error:
            # A missing model or a per-model rate limit should degrade to the
            # primary model rather than failing the request outright.
            if isinstance(fast_error, httpx.HTTPStatusError):
                fast_error = f"provider HTTP {fast_error.response.status_code}"
            self.log.warning(
                "%s | falling back to %s: %s", feature, self.model, fast_error
            )

        try:
            return await self._call_json(
                feature=feature,
                model=self.model,
                prompt=prompt,
                schema=schema,
                response_model=response_model,
                temperature=0.7,
                max_tokens=2048,
                budget=35.0,
            )
        except AIOutputError as error:
            self.log.error("%s | giving up after fallback: %s", feature, error)
            raise AIOutputError(public_error) from error

    # Hooks for providers whose models cannot take image or audio input directly.
    async def _prepare_idea(
        self, text: str, media: dict[str, str] | None
    ) -> tuple[str, dict[str, str] | None]:
        return prompts.idea(text), media

    async def _prepare_practice(
        self, media: dict[str, str]
    ) -> tuple[str, dict[str, str] | None]:
        return prompts.practice(), media

    async def suggest_goals(self, context: GoalSuggestionInput) -> GoalSuggestionSet:
        return await self._generate_fast_json(
            "suggest_goals",
            prompts.goal_suggestions(context),
            schemas.GOAL_SUGGESTIONS,
            GoalSuggestionSet,
            "We couldn't generate goal ideas right now. Please try rolling again.",
        )

    async def validate_goal(self, profile: Profile) -> GoalValidation:
        return await self._generate_fast_json(
            "validate_goal",
            prompts.goal_validation(profile),
            schemas.GOAL_VALIDATION,
            GoalValidation,
            "We couldn't validate this goal right now. Please try again.",
        )

    async def generate_roadmap(self, profile: Profile) -> RoadmapDraft:
        return await self._generate(
            "generate_roadmap", prompts.roadmap(profile), schemas.ROADMAP, RoadmapDraft
        )

    async def analyze_idea(self, text: str, media: dict[str, str] | None) -> IdeaAnalysis:
        prompt, prepared = await self._prepare_idea(text, media)
        return await self._generate(
            "analyze_idea", prompt, schemas.IDEA, IdeaAnalysis, prepared
        )

    async def generate_content(self, context: ContentContext) -> DirectionSet:
        return await self._generate(
            "generate_content", prompts.directions(context), schemas.DIRECTIONS, DirectionSet
        )

    async def generate_plan(self, context: PlanContext) -> GeneratedPlan:
        return await self._generate(
            "generate_plan", prompts.plan(context), schemas.PLAN, GeneratedPlan
        )

    async def platform_pulse(self, context: CreatorContext) -> PlatformPulse:
        return await self._generate(
            "platform_pulse", prompts.pulse(context), schemas.PULSE, PlatformPulse
        )

    async def analyze_practice(self, media: dict[str, str]) -> PracticeFeedback:
        prompt, prepared = await self._prepare_practice(media)
        return await self._generate(
            "analyze_practice", prompt, schemas.PRACTICE, PracticeFeedback, prepared
        )

    async def check_content(self, context: PrePublishContext) -> PrePublishResult:
        return await self._generate(
            "check_content", prompts.prepublish(context), schemas.PREPUBLISH, PrePublishResult
        )

    async def recovery_copy(self, context: RecoveryCopyContext) -> RecoveryCopy:
        # Uses the fast path: this is two short strings decorating a plan that is
        # already decided, so it must not hold the Recovery screen open for long.
        return await self._generate_fast_json(
            "recovery_copy",
            prompts.recovery_copy(context),
            schemas.RECOVERY_COPY,
            RecoveryCopy,
            "Could not write the comeback note just now.",
        )
