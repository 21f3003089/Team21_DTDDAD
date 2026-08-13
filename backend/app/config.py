from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    port: int = 4173
    ai_provider: str = "gemini"
    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"
    # Small, free-tier model for the cheap JSON calls (goal ideas, goal validation).
    fast_model: str = "gemini-3.5-flash-lite"
    gemini_base_url: str = "https://generativelanguage.googleapis.com/v1beta"

    # Used when AI_PROVIDER=groq. Only the gpt-oss models support strict
    # constrained decoding, so they are the defaults.
    groq_api_key: str = ""
    groq_model: str = "openai/gpt-oss-120b"
    groq_fast_model: str = "openai/gpt-oss-20b"
    groq_base_url: str = "https://api.groq.com/openai/v1"
    # Optional: Groq has no production vision model, so image analysis is off
    # unless you name one here.
    groq_vision_model: str = ""
    groq_transcription_model: str = "whisper-large-v3-turbo"
    data_file: Path = Path(__file__).resolve().parents[1] / "data" / "db.json"
    auth_username: str = "creator"
    auth_password: str = "creator-compass"
    session_secret: str = "change-this-demo-session-secret"
    log_level: str = "INFO"
    # A cycle is the product's unit of commitment. Direction is freely editable
    # for a short grace window — long enough to fix a mistake — and then settled
    # until the cycle ends, which also stops the most expensive AI call in the
    # app being triggered on a whim.
    direction_grace_hours: int = 48
    cycle_days: int = 28
    # Returns instant canned content instead of calling a model. Off by default;
    # /api/health reports liveAI:false when on, so it is never silent.
    ai_demo_mode: bool = False
    # Test-only. Exposes POST /api/dev/seed so end-to-end runs can create
    # deterministic state without spending real AI calls. Never enable in production.
    enable_dev_seed: bool = False

    model_config = SettingsConfigDict(
        env_file=Path(__file__).resolve().parents[1] / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


@lru_cache
def get_settings() -> Settings:
    return Settings()
