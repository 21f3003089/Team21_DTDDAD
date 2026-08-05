import hashlib
import hmac
import time

from fastapi import Cookie, HTTPException

from .config import get_settings

COOKIE_NAME = "creator_compass_session"
SESSION_SECONDS = 60 * 60 * 12


def _signature(username: str, expires: int) -> str:
    secret = get_settings().session_secret.encode()
    message = f"{username}:{expires}".encode()
    return hmac.new(secret, message, hashlib.sha256).hexdigest()


def create_session(username: str) -> str:
    expires = int(time.time()) + SESSION_SECONDS
    return f"{username}:{expires}:{_signature(username, expires)}"


def require_user(creator_compass_session: str | None = Cookie(default=None)) -> str:
    if not creator_compass_session:
        raise HTTPException(401, "Sign in required")
    try:
        username, raw_expires, signature = creator_compass_session.rsplit(":", 2)
        expires = int(raw_expires)
    except (ValueError, TypeError):
        raise HTTPException(401, "Invalid session")
    expected = _signature(username, expires)
    if expires < time.time() or not hmac.compare_digest(signature, expected):
        raise HTTPException(401, "Session expired")
    return username
