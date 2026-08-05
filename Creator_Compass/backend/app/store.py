import asyncio
import json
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


class JsonStore:
    def __init__(self, path: Path):
        self.path = path
        self._lock = asyncio.Lock()

    async def read(self) -> dict[str, Any]:
        async with self._lock:
            return await asyncio.to_thread(self._read_sync)

    async def update(self, mutation: Callable[[dict[str, Any]], Any]) -> Any:
        async with self._lock:
            state = await asyncio.to_thread(self._read_sync)
            result = mutation(state)
            await asyncio.to_thread(self._write_sync, state)
            return result

    async def reset(self) -> dict[str, Any]:
        async with self._lock:
            state = deepcopy(SEED)
            await asyncio.to_thread(self._write_sync, state)
            return state

    def _read_sync(self) -> dict[str, Any]:
        if not self.path.exists():
            self._write_sync(deepcopy(SEED))
        with self.path.open(encoding="utf-8") as file:
            stored = json.load(file)
            state = {**deepcopy(SEED), **stored}
            state["rewards"] = {**deepcopy(SEED["rewards"]), **stored.get("rewards", {})}
            roadmap = state.get("roadmap")
            if roadmap and roadmap.get("weeks") and "actions" in roadmap["weeks"][0]:
                state["roadmap"] = None
            return state

    def _write_sync(self, state: dict[str, Any]) -> None:
        self.path.parent.mkdir(parents=True, exist_ok=True)
        temporary = self.path.with_suffix(".tmp")
        temporary.write_text(
            json.dumps(state, indent=2, default=_encode), encoding="utf-8"
        )
        temporary.replace(self.path)
