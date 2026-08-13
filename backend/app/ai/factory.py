from app.config import Settings

from .base import AIProvider
from .demo import DemoProvider
from .gemini import GeminiProvider
from .groq import GroqProvider


def create_ai_provider(settings: Settings) -> AIProvider:
    # Checked first, and deliberately explicit: demo content is only ever served
    # when someone has asked for it, and the app says so via /api/health.
    if settings.ai_demo_mode:
        return DemoProvider()
    if settings.ai_provider == "gemini":
        return GeminiProvider(
            api_key=settings.gemini_api_key,
            model=settings.gemini_model,
            base_url=settings.gemini_base_url,
            fast_model=settings.fast_model,
        )
    if settings.ai_provider == "groq":
        return GroqProvider(
            api_key=settings.groq_api_key,
            model=settings.groq_model,
            base_url=settings.groq_base_url,
            fast_model=settings.groq_fast_model,
            vision_model=settings.groq_vision_model,
            transcription_model=settings.groq_transcription_model,
        )
    raise ValueError(
        f"Unsupported AI provider: {settings.ai_provider!r} (expected 'gemini' or 'groq')"
    )
