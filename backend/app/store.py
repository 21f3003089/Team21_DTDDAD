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


# A new creator starts at zero. The old seed handed out 120 coins, a six-day
# streak and a badge before any work had been done, which made every reward on
# the Progress screen unfalsifiable. Demo data now comes from /api/dev/seed.
SEED = {
    "profile": None,
    "roadmap": None,
    "ideas": [],
    "projects": [],
    "practices": [],
    "actions": [],
    "events": [],
    # Finished or abandoned four-week cycles, kept as history.
    "pastCycles": [],
    "focusProjectId": None,
    "rewards": {
        "coins": 0,
        "streak": 0,
        "badges": [],
        "coinHistory": [],
        # Days a recovery plan forgave, so a gap does not reset the rhythm.
        "excusedDays": [],
    },
}


WEEKDAYS = {
    "monday": 0, "mon": 0, "tuesday": 1, "tue": 1, "wednesday": 2, "wed": 2,
    "thursday": 3, "thu": 3, "friday": 4, "fri": 4, "saturday": 5, "sat": 5,
    "sunday": 6, "sun": 6,
}


def normalize_state(state: dict[str, Any], today: date | None = None) -> bool:
    """Bring a stored record up to the current shape. Returns True if it changed.

    Must stay idempotent: ``_read_sync`` writes the file back whenever this
    reports a change, so a migration that always reports True would rewrite the
    store on every single read.
    """
    changed = normalize_project_schedule(state, today)
    if state.setdefault("events", []) is None:
        state["events"] = []
    state.setdefault("pastCycles", [])
    rewards = state.setdefault("rewards", {})
    for key, empty in (("badges", []), ("coinHistory", []), ("excusedDays", [])):
        if key not in rewards:
            rewards[key] = list(empty)
            changed = True
    for project in state.get("projects", []):
        # A project published before the lifecycle existed left no trace on the
        # record itself, only an entry in the action log. Recover it from there
        # rather than letting the project look publishable a second time.
        if "status" in project and project["status"] != "published" and _was_published(state, project["id"]):
            project["status"] = "published"
            changed = True
    return changed


def _was_published(state: dict[str, Any], project_id: str) -> bool:
    """Only treat an action as proof when both the type and the project match.

    An ambiguous record is left alone: wrongly locking a live project is worse
    than letting one legacy record stay publishable.
    """
    return any(
        action.get("type") == "published" and action.get("project_id") == project_id
        for action in state.get("actions", [])
    )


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
            if normalize_state(state):
                self._write_sync(state)
            return state

    def _write_sync(self, state: dict[str, Any]) -> None:
        self.path.parent.mkdir(parents=True, exist_ok=True)
        temporary = self.path.with_suffix(".tmp")
        temporary.write_text(
            json.dumps(state, indent=2, default=_encode), encoding="utf-8"
        )
        temporary.replace(self.path)
