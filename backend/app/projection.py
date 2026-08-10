"""One feed of scheduled work, and one answer to "what now?".

`docs/EXPERIENCE_ENHANCEMENTS.md` specifies a typed `ScheduledItem` and is
explicit that "the calendar should be a view over persisted scheduled work, not
a second task store". Before this existed, the calendar derived itself from
project tasks alone, so roadmap milestones were invisible on it and Home, the
Planner and Progress each re-derived "the next thing" from different data and
could disagree.

Roadmap tasks answer *what to do next and why*; project tasks answer *when the
production work happens*. They stay separate records — this module only projects
both onto a common shape so a calendar can render them together.
"""

from __future__ import annotations

from datetime import date
from typing import Any

PROJECT_COLORS = ("#7c5cff", "#ff6b6b", "#24b47e", "#246bfd", "#f4a340")
ROADMAP_COLOR = "#8b7cf6"

SOURCE_ROADMAP = "roadmap_task"
SOURCE_PROJECT = "project_task"


def project_color(project_id: str) -> str:
    return PROJECT_COLORS[abs(sum(ord(char) for char in project_id)) % len(PROJECT_COLORS)]


def scheduled_items(state: dict[str, Any]) -> list[dict[str, Any]]:
    """Every piece of dated work, from both stores, in one shape."""
    items: list[dict[str, Any]] = []

    for project in state.get("projects", []):
        if project.get("status") == "archived":
            continue
        colour = project_color(project["id"])
        for task in project.get("tasks", []):
            items.append(
                {
                    "id": f"{SOURCE_PROJECT}:{project['id']}:{task['id']}",
                    "sourceType": SOURCE_PROJECT,
                    "sourceId": task["id"],
                    "title": task.get("title", ""),
                    "projectId": project["id"],
                    "projectTitle": project.get("title", ""),
                    "actionType": task.get("type", ""),
                    "scheduledDate": task.get("scheduledDate"),
                    "scheduledTime": task.get("scheduledTime"),
                    "durationMinutes": int(task.get("minutes") or 0),
                    "status": "completed" if task.get("done") else "pending",
                    "color": colour,
                }
            )

    roadmap = state.get("roadmap")
    if roadmap:
        for week in roadmap.get("weeks", []):
            for task in week.get("tasks", []):
                # Only milestones the creator has deliberately put on a day.
                if not task.get("scheduledFor"):
                    continue
                items.append(
                    {
                        "id": f"{SOURCE_ROADMAP}:{task['id']}",
                        "sourceType": SOURCE_ROADMAP,
                        "sourceId": task["id"],
                        "title": task.get("title", ""),
                        "projectId": None,
                        "projectTitle": f"Week {week.get('week')} · {week.get('title', '')}",
                        "actionType": task.get("actionType", ""),
                        "scheduledDate": task.get("scheduledFor"),
                        "scheduledTime": task.get("scheduledTime"),
                        "durationMinutes": int(task.get("estimatedMinutes") or 0),
                        "status": task.get("status", "locked"),
                        "color": ROADMAP_COLOR,
                    }
                )

    return items


def next_action(state: dict[str, Any], today: date | None = None) -> dict[str, Any] | None:
    """The single next thing to do, resolved once and shared by every screen.

    Precedence, most urgent first:

    1. Work whose day has passed and is still unfinished.
    2. Work scheduled for today.
    3. The next scheduled block ahead.
    4. The roadmap action that is currently available.
    5. Capture an idea — the entry point when nothing else exists yet.
    """
    anchor = (today or date.today()).isoformat()
    items = [item for item in scheduled_items(state) if item["status"] not in {"completed", "locked"}]
    dated = sorted(
        (item for item in items if item["scheduledDate"]),
        key=lambda item: (item["scheduledDate"], item["scheduledTime"] or "99:99"),
    )

    overdue = [item for item in dated if item["scheduledDate"] < anchor]
    if overdue:
        return _from_item(overdue[0], "This slipped past — pick it back up when you can.")

    todays = [item for item in dated if item["scheduledDate"] == anchor]
    if todays:
        return _from_item(todays[0], "Scheduled for today.")

    upcoming = [item for item in dated if item["scheduledDate"] > anchor]
    if upcoming:
        return _from_item(upcoming[0], "Your next block.")

    roadmap = state.get("roadmap")
    if roadmap:
        for week in roadmap.get("weeks", []):
            for task in week.get("tasks", []):
                if task.get("status") == "available":
                    return {
                        "sourceType": SOURCE_ROADMAP,
                        "sourceId": task["id"],
                        "title": task.get("title", ""),
                        "detail": task.get("description", ""),
                        "reason": f"Week {week.get('week')} of your roadmap.",
                        "route": "/roadmap",
                        "scheduledDate": task.get("scheduledFor"),
                        "minutes": int(task.get("estimatedMinutes") or 0),
                    }

    return {
        "sourceType": "idea",
        "sourceId": None,
        "title": "Capture something worth sharing",
        "detail": "Start with a story, question, or observation from your day.",
        "reason": "Everything else starts here.",
        "route": "/ideas",
        "scheduledDate": None,
        "minutes": 10,
    }


def _from_item(item: dict[str, Any], reason: str) -> dict[str, Any]:
    return {
        "sourceType": item["sourceType"],
        "sourceId": item["sourceId"],
        "title": item["title"],
        "detail": item["projectTitle"],
        "reason": reason,
        "route": "/planner",
        "scheduledDate": item["scheduledDate"],
        "minutes": item["durationMinutes"],
    }
