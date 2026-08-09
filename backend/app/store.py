import asyncio
import base64
import hashlib
import hmac
import json
import os
import sqlite3
from copy import deepcopy
from datetime import date, datetime
from pathlib import Path
from typing import Any, Callable


def _encode(value: Any) -> str:
    """Last-resort encoder so a stray datetime cannot fail a whole write."""
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    raise TypeError(f"Cannot persist object of type {type(value).__name__}")


SEED = {
    "profile": None,
    "roadmap": None,
    "ideas": [],
    "projects": [],
    "practices": [],
    "actions": [],
    "focusProjectId": None,
    "rewards": {
        "coins": 120,
        "streak": 6,
        "badges": ["Week in Motion"],
        "coinHistory": [
            {"label": "Week in Motion badge", "amount": 30, "type": "badge"},
            {"label": "Creator profile completed", "amount": 20, "type": "profile"},
        ],
    },
}


class SqliteStore:
    """Small SQLite persistence layer with one isolated state document per user.

    The product already works with one state document, so retaining that shape keeps
    feature code simple while SQLite provides durable user accounts and user isolation.
    """

    def __init__(self, path: Path, legacy_json_path: Path, seed_username: str, seed_password: str):
        self.path = path
        self.legacy_json_path = legacy_json_path
        self._lock = asyncio.Lock()
        self._initialize(seed_username, seed_password)

    async def read(self, username: str) -> dict[str, Any]:
        async with self._lock:
            return await asyncio.to_thread(self._read_state, username)

    async def update(self, username: str, mutation: Callable[[dict[str, Any]], Any]) -> Any:
        async with self._lock:
            state = await asyncio.to_thread(self._read_state, username)
            result = mutation(state)
            await asyncio.to_thread(self._write_state, username, state)
            return result

    async def reset(self, username: str) -> dict[str, Any]:
        async with self._lock:
            state = deepcopy(SEED)
            await asyncio.to_thread(self._write_state, username, state)
            return state

    async def register_user(self, username: str, password: str) -> bool:
        async with self._lock:
            return await asyncio.to_thread(self._create_user, username, password)

    async def verify_user(self, username: str, password: str) -> bool:
        async with self._lock:
            return await asyncio.to_thread(self._verify_user, username, password)

    def _connect(self) -> sqlite3.Connection:
        connection = sqlite3.connect(self.path)
        connection.row_factory = sqlite3.Row
        return connection

    def _initialize(self, seed_username: str, seed_password: str) -> None:
        self.path.parent.mkdir(parents=True, exist_ok=True)
        with self._connect() as connection:
            connection.execute(
                """
                CREATE TABLE IF NOT EXISTS users (
                    username TEXT PRIMARY KEY COLLATE NOCASE,
                    password_hash TEXT NOT NULL,
                    created_at TEXT NOT NULL
                )
                """
            )
            connection.execute(
                """
                CREATE TABLE IF NOT EXISTS creator_states (
                    username TEXT PRIMARY KEY COLLATE NOCASE,
                    state_json TEXT NOT NULL,
                    updated_at TEXT NOT NULL,
                    FOREIGN KEY(username) REFERENCES users(username) ON DELETE CASCADE
                )
                """
            )
            connection.execute(
                """
                CREATE TABLE IF NOT EXISTS task_chat_messages (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    username TEXT NOT NULL COLLATE NOCASE,
                    task_id TEXT NOT NULL,
                    role TEXT NOT NULL CHECK(role IN ('user', 'assistant')),
                    text TEXT NOT NULL,
                    attachment_data TEXT,
                    attachment_name TEXT,
                    attachment_mime TEXT,
                    created_at TEXT NOT NULL,
                    FOREIGN KEY(username) REFERENCES users(username) ON DELETE CASCADE
                )
                """
            )
            connection.execute(
                "CREATE INDEX IF NOT EXISTS task_chat_by_task "
                "ON task_chat_messages (username, task_id, id)"
            )
        self._create_user(seed_username, seed_password)
        self._migrate_legacy_state(seed_username)

    @staticmethod
    def _password_hash(password: str, salt: bytes | None = None) -> str:
        salt = salt or os.urandom(16)
        digest = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=2**14, r=8, p=1)
        return "scrypt$" + base64.b64encode(salt).decode() + "$" + base64.b64encode(digest).decode()

    @staticmethod
    def _password_matches(password: str, stored: str) -> bool:
        try:
            _, encoded_salt, encoded_digest = stored.split("$", 2)
            expected = SqliteStore._password_hash(password, base64.b64decode(encoded_salt))
            return hmac.compare_digest(expected, stored)
        except (ValueError, TypeError):
            return False

    def _create_user(self, username: str, password: str) -> bool:
        now = datetime.utcnow().isoformat() + "Z"
        with self._connect() as connection:
            try:
                connection.execute(
                    "INSERT INTO users (username, password_hash, created_at) VALUES (?, ?, ?)",
                    (username, self._password_hash(password), now),
                )
                connection.execute(
                    "INSERT INTO creator_states (username, state_json, updated_at) VALUES (?, ?, ?)",
                    (username, json.dumps(deepcopy(SEED), default=_encode), now),
                )
            except sqlite3.IntegrityError:
                return False
        return True

    def _verify_user(self, username: str, password: str) -> bool:
        with self._connect() as connection:
            row = connection.execute(
                "SELECT password_hash FROM users WHERE username = ?", (username,)
            ).fetchone()
        return bool(row and self._password_matches(password, row["password_hash"]))

    def _migrate_legacy_state(self, username: str) -> None:
        """Import the old demo data once, without overwriting existing SQLite data."""
        if not self.legacy_json_path.exists():
            return
        with self._connect() as connection:
            existing = connection.execute(
                "SELECT state_json FROM creator_states WHERE username = ?", (username,)
            ).fetchone()
        if not existing or json.loads(existing["state_json"]) != SEED:
            return
        try:
            legacy = json.loads(self.legacy_json_path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            return
        self._write_state(username, self._normalise_state(legacy))

    def _read_state(self, username: str) -> dict[str, Any]:
        with self._connect() as connection:
            row = connection.execute(
                "SELECT state_json FROM creator_states WHERE username = ?", (username,)
            ).fetchone()
        if not row:
            raise LookupError("User account not found")
        return self._normalise_state(json.loads(row["state_json"]))

    @staticmethod
    def _normalise_state(stored: dict[str, Any]) -> dict[str, Any]:
        state = {**deepcopy(SEED), **stored}
        state["rewards"] = {**deepcopy(SEED["rewards"]), **stored.get("rewards", {})}
        roadmap = state.get("roadmap")
        if roadmap and roadmap.get("weeks") and "actions" in roadmap["weeks"][0]:
            state["roadmap"] = None
        return state

    def _write_state(self, username: str, state: dict[str, Any]) -> None:
        now = datetime.utcnow().isoformat() + "Z"
        with self._connect() as connection:
            result = connection.execute(
                "UPDATE creator_states SET state_json = ?, updated_at = ? WHERE username = ?",
                (json.dumps(state, default=_encode), now, username),
            )
        if result.rowcount != 1:
            raise LookupError("User account not found")

    async def list_task_chat(self, username: str, task_id: str) -> list[dict[str, Any]]:
        async with self._lock:
            return await asyncio.to_thread(self._list_task_chat, username, task_id)

    async def add_task_chat_message(
        self,
        username: str,
        task_id: str,
        role: str,
        text: str,
        attachment_data: str | None = None,
        attachment_name: str | None = None,
        attachment_mime: str | None = None,
    ) -> dict[str, Any]:
        async with self._lock:
            return await asyncio.to_thread(
                self._add_task_chat_message,
                username,
                task_id,
                role,
                text,
                attachment_data,
                attachment_name,
                attachment_mime,
            )

    def _list_task_chat(self, username: str, task_id: str) -> list[dict[str, Any]]:
        with self._connect() as connection:
            rows = connection.execute(
                """
                SELECT id, role, text, attachment_name, attachment_mime, created_at
                FROM task_chat_messages
                WHERE username = ? AND task_id = ?
                ORDER BY id
                """,
                (username, task_id),
            ).fetchall()
        return [
            {
                "id": row["id"],
                "role": row["role"],
                "text": row["text"],
                "attachmentName": row["attachment_name"],
                "attachmentMime": row["attachment_mime"],
                "createdAt": row["created_at"],
            }
            for row in rows
        ]

    def _add_task_chat_message(
        self,
        username: str,
        task_id: str,
        role: str,
        text: str,
        attachment_data: str | None,
        attachment_name: str | None,
        attachment_mime: str | None,
    ) -> dict[str, Any]:
        created_at = datetime.utcnow().isoformat() + "Z"
        with self._connect() as connection:
            cursor = connection.execute(
                """
                INSERT INTO task_chat_messages
                (username, task_id, role, text, attachment_data, attachment_name, attachment_mime, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (username, task_id, role, text, attachment_data, attachment_name, attachment_mime, created_at),
            )
        return {
            "id": cursor.lastrowid,
            "role": role,
            "text": text,
            "attachmentName": attachment_name,
            "attachmentMime": attachment_mime,
            "createdAt": created_at,
        }
