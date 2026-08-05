import logging
import re
from typing import Any

import httpx
from pydantic import BaseModel

from .base import Candidate, EmptyCandidateError, JsonFeatureProvider
from .security import SYSTEM_INSTRUCTION

logger = logging.getLogger("app.ai.gemini")


def parse_data_url(value: str) -> dict[str, str]:
    match = re.match(r"^data:([^;]+);base64,(.+)$", value, re.DOTALL)
    if not match:
        raise ValueError("Invalid media data")
    return {"mime_type": match.group(1), "data": match.group(2)}


def read_candidate(result: dict[str, Any]) -> Candidate:
    """Pull text out of a generateContent response, or explain why there is none."""
    feedback = result.get("promptFeedback") or {}
    if feedback.get("blockReason"):
        raise EmptyCandidateError(
            f"prompt rejected by safety filter (blockReason={feedback['blockReason']})"
        )

    candidates = result.get("candidates") or []
    if not candidates:
        raise EmptyCandidateError("provider returned zero candidates")

    candidate = candidates[0]
    usage = result.get("usageMetadata") or {}
    parts = (candidate.get("content") or {}).get("parts") or []
    parsed = Candidate(
        # `thought` parts are the model's reasoning, never the answer.
        text="".join(
            part.get("text", "")
            for part in parts
            if isinstance(part, dict) and not part.get("thought")
        ),
        finish_reason=candidate.get("finishReason") or "UNSPECIFIED",
        prompt_tokens=usage.get("promptTokenCount", 0),
        output_tokens=usage.get("candidatesTokenCount", 0),
        thought_tokens=usage.get("thoughtsTokenCount", 0),
    )

    if not parsed.text.strip():
        if parsed.finish_reason == "MAX_TOKENS":
            raise EmptyCandidateError(
                "hit maxOutputTokens before emitting any answer text "
                f"({parsed.thought_tokens} tokens spent on thinking)"
            )
        raise EmptyCandidateError(
            f"model emitted no content (finishReason={parsed.finish_reason})"
        )
    return parsed


class GeminiProvider(JsonFeatureProvider):
    name = "gemini"

    def __init__(self, api_key: str, model: str, base_url: str, fast_model: str):
        if not api_key or api_key == "replace_with_your_google_ai_studio_key":
            raise ValueError("GEMINI_API_KEY is required in backend/.env")
        self.api_key = api_key
        self.model = model
        self.fast_model = fast_model
        self.base_url = base_url.rstrip("/")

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
        parts: list[dict[str, Any]] = [{"text": prompt}]
        if media:
            parts.append({"inline_data": media})

        generation: dict[str, Any] = {
            "temperature": temperature,
            "candidateCount": 1,
            "maxOutputTokens": max_tokens,
            "responseMimeType": "application/json",
            "responseSchema": schema,
        }
        # 2.5 models think by default and thinking tokens are billed against
        # maxOutputTokens, so cap them or a long answer never gets emitted.
        if model.startswith("gemini-2.5"):
            generation["thinkingConfig"] = {"thinkingBudget": 2048}

        payload = {
            "systemInstruction": {"parts": [{"text": SYSTEM_INSTRUCTION}]},
            "contents": [{"role": "user", "parts": parts}],
            "generationConfig": generation,
        }

        url = f"{self.base_url}/models/{model}:generateContent"
        async with httpx.AsyncClient(timeout=timeout) as client:
            response = await client.post(
                url, headers={"x-goog-api-key": self.api_key}, json=payload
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
        return read_candidate(response.json())
