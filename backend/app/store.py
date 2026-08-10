import asyncio
import json
from copy import deepcopy
from datetime import date, datetime, timedelta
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


WEEKDAYS = {
    "monday": 0, "mon": 0, "tuesday": 1, "tue": 1, "wednesday": 2, "wed": 2,
    "thursday": 3, "thu": 3, "friday": 4, "fri": 4, "saturday": 5, "sat": 5,
    "sunday": 6, "sun": 6,
}


def normalize_project_schedule(state: dict[str, Any], today: date | None = None) -> bool:
    """Backfill real calendar dates for legacy AI plans without discarding their day labels."""
    changed = False
    anchor_today = today or date.today()
    for project in state.get("projects", []):
        created_raw = str(project.get("createdAt", ""))[:10]
        try:
            anchor = date.fromisoformat(created_raw)
        except ValueError:
            anchor = anchor_today
        scheduled: list[str] = []
        cursor = anchor
        for task in project.get("tasks", []):
            if "scheduledDate" not in task:
                raw_day = str(task.get("day", "")).strip().lower().split(",", 1)[0]
                target = WEEKDAYS.get(raw_day)
                if target is None:
                    task["scheduledDate"] = None
                else:
                    offset = (target - cursor.weekday()) % 7
                    task_date = cursor + timedelta(days=offset)
                    task["scheduledDate"] = task_date.isoformat()
                    cursor = task_date
                changed = True
            if "scheduledTime" not in task:
                task["scheduledTime"] = None
                changed = True
            if task.get("scheduledDate"):
                scheduled.append(task["scheduledDate"])
        if "publishTarget" not in project:
            project["publishTarget"] = max(scheduled) if scheduled else None
            changed = True
    return changed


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
            if normalize_project_schedule(state):
                self._write_sync(state)
            return state

    def _write_sync(self, state: dict[str, Any]) -> None:
        self.path.parent.mkdir(parents=True, exist_ok=True)
        temporary = self.path.with_suffix(".tmp")
        temporary.write_text(
            json.dumps(state, indent=2, default=_encode), encoding="utf-8"
        )
        temporary.replace(self.path)
