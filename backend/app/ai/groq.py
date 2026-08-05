"""Groq provider (OpenAI-compatible chat completions).

Chosen for its free-tier headroom — 14,400 requests/day on the small models
versus roughly 1,000 on Google AI Studio and 50 on OpenRouter — and for latency.

Two capability gaps versus Gemini, both handled explicitly rather than silently:
  * Strict constrained decoding runs only on the `openai/gpt-oss-*` models, so
    those are the defaults. Other models fall back to best-effort JSON mode.
  * Groq chat models take text and images, not audio. Practice recordings are
    transcribed with Whisper first, then assessed from the transcript.
"""

import logging
from typing import Any

import httpx
from pydantic import BaseModel

from . import prompts, schemas
from .base import AIOutputError, Candidate, EmptyCandidateError, JsonFeatureProvider
from .security import SYSTEM_INSTRUCTION

logger = logging.getLogger("app.ai.groq")

# Only these support response_format strict mode with constrained decoding.
STRICT_MODELS = ("openai/gpt-oss-20b", "openai/gpt-oss-120b", "openai/gpt-oss-safeguard-20b")


def read_choice(result: dict[str, Any]) -> Candidate:
    """Pull text out of a chat completion, or explain why there is none."""
    choices = result.get("choices") or []
    if not choices:
        raise EmptyCandidateError("provider returned zero choices")

    choice = choices[0]
    usage = result.get("usage") or {}
    message = choice.get("message") or {}
    finish_reason = choice.get("finish_reason") or "unspecified"
    parsed = Candidate(
        text=message.get("content") or "",
        finish_reason=finish_reason,
        prompt_tokens=usage.get("prompt_tokens", 0),
        output_tokens=usage.get("completion_tokens", 0),
        thought_tokens=(usage.get("completion_tokens_details") or {}).get(
            "reasoning_tokens", 0
        ),
    )

    if not parsed.text.strip():
        if finish_reason == "length":
            raise EmptyCandidateError(
                "hit max_completion_tokens before emitting any answer text "
                f"({parsed.thought_tokens} tokens spent on reasoning)"
            )
        if finish_reason == "content_filter":
            raise EmptyCandidateError("response blocked by the provider content filter")
        raise EmptyCandidateError(f"model emitted no content (finish_reason={finish_reason})")
    return parsed


class GroqProvider(JsonFeatureProvider):
    name = "groq"

    def __init__(
        self,
        api_key: str,
        model: str,
        base_url: str,
        fast_model: str,
        vision_model: str = "",
        transcription_model: str = "whisper-large-v3-turbo",
    ):
        if not api_key or api_key.startswith("replace_with"):
            raise ValueError("GROQ_API_KEY is required in backend/.env")
        self.api_key = api_key
        self.model = model
        self.fast_model = fast_model
        self.vision_model = vision_model
        self.transcription_model = transcription_model
        self.base_url = base_url.rstrip("/")

    def _headers(self) -> dict[str, str]:
        return {"Authorization": f"Bearer {self.api_key}"}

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
        content: Any = prompt
        if media:
            if not self.vision_model:
                raise AIOutputError(
                    "This provider has no vision model configured. Set GROQ_VISION_MODEL "
                    "or use AI_PROVIDER=gemini for image analysis."
                )
            model = self.vision_model
            content = [
                {"type": "text", "text": prompt},
                {
                    "type": "image_url",
                    "image_url": {
                        "url": f"data:{media['mime_type']};base64,{media['data']}"
                    },
                },
            ]

        payload: dict[str, Any] = {
            "model": model,
            "messages": [
                {"role": "system", "content": SYSTEM_INSTRUCTION},
                {"role": "user", "content": content},
            ],
            "temperature": temperature,
            "max_completion_tokens": max_tokens,
            "response_format": {
                "type": "json_schema",
                "json_schema": {
                    "name": response_model.__name__,
                    # Constrained decoding guarantees schema adherence, but only
                    # the gpt-oss family implements it.
                    "strict": model in STRICT_MODELS,
                    "schema": schemas.to_strict_json_schema(schema),
                },
            },
        }

        async with httpx.AsyncClient(timeout=timeout) as client:
            response = await client.post(
                f"{self.base_url}/chat/completions",
                headers=self._headers(),
                json=payload,
            )
        if response.is_error:
            logger.error(
                "%s | %s | HTTP %s from provider: %s",
                feature,
                model,
                response.status_code,
                " ".join(response.text.split())[:300],
            )
        response.raise_for_status()
        return read_choice(response.json())

    async def _transcribe(self, media: dict[str, str]) -> str:
        """Groq chat models cannot take audio, so run Whisper first."""
        import base64

        audio = base64.b64decode(media["data"])
        extension = (media.get("mime_type") or "audio/webm").split("/")[-1].split(";")[0]
        async with httpx.AsyncClient(timeout=httpx.Timeout(60, connect=10)) as client:
            response = await client.post(
                f"{self.base_url}/audio/transcriptions",
                headers=self._headers(),
                files={"file": (f"practice.{extension}", audio, media["mime_type"])},
                data={"model": self.transcription_model, "response_format": "json"},
            )
        if response.is_error:
            logger.error(
                "analyze_practice | %s | HTTP %s from provider: %s",
                self.transcription_model,
                response.status_code,
                " ".join(response.text.split())[:300],
            )
        response.raise_for_status()
        text = (response.json().get("text") or "").strip()
        if not text:
            raise AIOutputError(
                "We couldn't hear anything in that recording. Please try again."
            )
        logger.info(
            "analyze_practice | %s | transcribed %s chars", self.transcription_model, len(text)
        )
        return text

    async def _prepare_practice(
        self, media: dict[str, str]
    ) -> tuple[str, dict[str, str] | None]:
        return prompts.practice(await self._transcribe(media)), None
