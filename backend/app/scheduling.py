"""Calendar arithmetic for the Planner.

Pure functions: no store, no AI, no clock beyond the ``today`` you pass in. That
is deliberate. ``docs/AI_SECURITY.md`` reserves "task IDs, ordering, status,
timestamps, dependencies, rewards, and unlock rules" for the application, and a
scheduled date is a timestamp. It also has to be right: a suggested slot that
lands on a day the creator marked unavailable, or on top of an existing block,
is worse than no suggestion.

The model still decides *what* the blocks are — a gaming creator and a fashion
creator get entirely different production tasks. This module only decides *when*
they land, and says so in plain language.
"""

from __future__ import annotations

import re
from datetime import date, datetime, time, timedelta
from typing import Any, Iterable

WEEKDAY_INDEX: dict[str, int] = {
    "monday": 0, "mon": 0, "tuesday": 1, "tue": 1, "tues": 1, "wednesday": 2, "wed": 2,
    "thursday": 3, "thu": 3, "thur": 3, "thurs": 3, "friday": 4, "fri": 4,
    "saturday": 5, "sat": 5, "sunday": 6, "sun": 6,
}
WEEKDAY_NAMES = ("Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday")
ALL_WEEKDAYS = frozenset(range(7))

# Tried in order. Evening first because the research profile is creators fitting
# this around work or study.
DEFAULT_TIMES = (time(19, 0), time(18, 0), time(20, 0), time(10, 0), time(16, 0))
MORNING_TIMES = (time(7, 30), time(9, 0), time(10, 0), time(11, 0))
AFTERNOON_TIMES = (time(14, 0), time(15, 0), time(16, 0), time(13, 0))
EVENING_TIMES = (time(19, 0), time(20, 0), time(18, 0), time(21, 0))

# How far ahead suggest_slots will look before giving up.
SEARCH_HORIZON_DAYS = 21
# Projects whose blocks should not occupy time, be treated as missed, or be
# offered up for scheduling. Pausing is a deliberate "not now" — treating parked
# work as overdue would be exactly the guilt-by-default the product rules out.
DORMANT_STATUSES = frozenset({"archived", "published", "paused"})
MIN_BLOCK_MINUTES = 10
# Shrink factor when a block is made lighter, rounded to a friendly 5 minutes.
LIGHTER_RATIO = 0.6


def parse_weekday(label: str) -> int | None:
    """Map a free-text day label ("Thu, 7:00 PM") onto a weekday index."""
    token = str(label or "").strip().lower().split(",", 1)[0].strip()
    return WEEKDAY_INDEX.get(token)


def available_weekdays(profile: dict[str, Any] | None) -> set[int]:
    """Weekday indices the creator said they can work.

    An unparseable answer falls back to every day. Never refuse to schedule
    because onboarding produced a phrase we did not anticipate — an empty set
    would leave the creator with a planner that can suggest nothing at all.
    """
    days = (profile or {}).get("days") or []
    parsed = {index for index in (parse_weekday(day) for day in days) if index is not None}
    return parsed or set(ALL_WEEKDAYS)


def weekly_capacity_minutes(profile: dict[str, Any] | None) -> int:
    """Read "3 hours / week" or "30 minutes / day" into minutes per week."""
    raw = str((profile or {}).get("time") or "").lower()
    match = re.search(r"(\d+(?:\.\d+)?)\s*(hour|hr|minute|min)", raw)
    if not match:
        return 180
    amount = float(match.group(1))
    minutes = amount * 60 if match.group(2).startswith(("hour", "hr")) else amount
    if "day" in raw:
        minutes *= 7
    return max(30, int(minutes))


def daily_capacity_minutes(profile: dict[str, Any] | None) -> int:
    """Roughly how much work one available day should hold."""
    days = len(available_weekdays(profile)) or 7
    return max(MIN_BLOCK_MINUTES, weekly_capacity_minutes(profile) // days)


def preferred_times(profile: dict[str, Any] | None) -> list[time]:
    """Candidate start times, best first, biased by any hint in the profile."""
    settings = profile or {}
    hints = [settings.get("time"), *(settings.get("days") or [])]
    raw = " ".join(str(value) for value in hints if value).lower()
    if "morning" in raw:
        return list(MORNING_TIMES)
    if "afternoon" in raw:
        return list(AFTERNOON_TIMES)
    if "evening" in raw or "night" in raw:
        return list(EVENING_TIMES)
    return list(DEFAULT_TIMES)


def _parse_time(value: Any) -> time | None:
    if isinstance(value, time):
        return value
    text = str(value or "").strip()
    if not text:
        return None
    try:
        return datetime.strptime(text[:5], "%H:%M").time()
    except ValueError:
        return None


def _parse_date(value: Any) -> date | None:
    if isinstance(value, date):
        return value
    text = str(value or "").strip()[:10]
    if not text:
        return None
    try:
        return date.fromisoformat(text)
    except ValueError:
        return None


def scheduled_blocks(projects: Iterable[dict[str, Any]], on: date, *, skip_task_id: str | None = None) -> list[dict[str, Any]]:
    """Every block already committed to a given day, across live projects."""
    blocks = []
    for project in projects:
        if project.get("status") in DORMANT_STATUSES:
            continue
        for task in project.get("tasks", []):
            if task.get("id") == skip_task_id or task.get("done"):
                continue
            if _parse_date(task.get("scheduledDate")) != on:
                continue
            blocks.append(task)
    return blocks


def day_load_minutes(projects: Iterable[dict[str, Any]], on: date, *, skip_task_id: str | None = None) -> int:
    return sum(int(task.get("minutes") or 0) for task in scheduled_blocks(projects, on, skip_task_id=skip_task_id))


def _overlaps(start: time, minutes: int, other_start: time, other_minutes: int) -> bool:
    def to_minutes(value: time) -> int:
        return value.hour * 60 + value.minute

    begin, end = to_minutes(start), to_minutes(start) + minutes
    other_begin, other_end = to_minutes(other_start), to_minutes(other_start) + other_minutes
    return begin < other_end and other_begin < end


def is_free(projects: Iterable[dict[str, Any]], on: date, start: time, minutes: int, *, skip_task_id: str | None = None) -> bool:
    for task in scheduled_blocks(projects, on, skip_task_id=skip_task_id):
        other_start = _parse_time(task.get("scheduledTime"))
        if other_start is None:
            continue  # An untimed block floats; it cannot collide with anything.
        if _overlaps(start, minutes, other_start, int(task.get("minutes") or 0)):
            return False
    return True


def lighter_minutes(minutes: int) -> int:
    """A smaller version of a block: ~60%, rounded to 5, never below the floor."""
    reduced = int(round(minutes * LIGHTER_RATIO / 5.0) * 5)
    return max(MIN_BLOCK_MINUTES, min(reduced, minutes))


def size_options(minutes: int) -> list[dict[str, Any]]:
    """The two choices from the reschedule design: keep the scope, or lighten it."""
    options = [{"minutes": minutes, "label": f"{minutes} minutes", "detail": "Keep current scope", "lighter": False}]
    reduced = lighter_minutes(minutes)
    if reduced < minutes:
        options.append({"minutes": reduced, "label": f"{reduced} minutes", "detail": "Make it lighter", "lighter": True})
    return options


def format_slot_label(on: date, start: time) -> str:
    hour = start.hour % 12 or 12
    suffix = "AM" if start.hour < 12 else "PM"
    minute = f":{start.minute:02d}" if start.minute else ":00"
    return f"{WEEKDAY_NAMES[on.weekday()]}, {hour}{minute} {suffix}"


def planner_check(
    *,
    profile: dict[str, Any] | None,
    projects: Iterable[dict[str, Any]],
    project: dict[str, Any],
    task: dict[str, Any],
    target_date: date,
    minutes: int,
) -> dict[str, Any]:
    """The yellow "Planner check" sentence, as a fact rather than a guess.

    Only two tones, ``ok`` and ``caution``. There is deliberately no "blocked"
    state: the creator's call always wins, and the product principles rule out
    guilt-based messaging. Templated from computed facts so it is both truthful
    and testable — a sentence like "this still leaves enough time to practise
    before Saturday" is a claim about the schedule, and a model can assert it
    falsely.
    """
    projects = list(projects)
    publish_target = _parse_date(project.get("publishTarget"))
    weekdays = available_weekdays(profile)
    capacity = daily_capacity_minutes(profile)
    load = day_load_minutes(projects, target_date, skip_task_id=task.get("id")) + minutes

    if publish_target and target_date > publish_target:
        return {
            "tone": "caution",
            "message": (
                f"This lands after your {publish_target.strftime('%d %b')} publish target. "
                "You can move the target too."
            ),
        }
    if target_date.weekday() not in weekdays:
        return {
            "tone": "caution",
            "message": f"You marked {WEEKDAY_NAMES[target_date.weekday()]} as a day off. It's your call.",
        }
    if load > capacity:
        return {
            "tone": "caution",
            "message": f"That day would hold {load} minutes of creator work. A lighter block fits better.",
        }

    remaining = [
        item
        for item in project.get("tasks", [])
        if not item.get("done") and item.get("id") != task.get("id")
    ]
    later = [item for item in remaining if (_parse_date(item.get("scheduledDate")) or date.max) > target_date]
    if publish_target and later:
        return {
            "tone": "ok",
            "message": (
                f"This still leaves time for {len(later)} more block{'s' if len(later) > 1 else ''} "
                f"before you publish on {publish_target.strftime('%d %b')}."
            ),
        }
    if publish_target:
        days_left = (publish_target - target_date).days
        if days_left >= 0:
            return {"tone": "ok", "message": f"That's {days_left} day{'s' if days_left != 1 else ''} before your publish target."}
    return {"tone": "ok", "message": f"{WEEKDAY_NAMES[target_date.weekday()]} is one of your working days."}


def suggest_slots(
    *,
    profile: dict[str, Any] | None,
    projects: Iterable[dict[str, Any]],
    project: dict[str, Any],
    task: dict[str, Any],
    from_date: date,
    limit: int = 5,
) -> list[dict[str, Any]]:
    """Concrete, collision-free times to move a block to.

    Each slot carries a planner-check sentence per available size, so the drawer
    can update the yellow message as the creator switches between "keep current
    scope" and "make it lighter" without another round trip.
    """
    projects = list(projects)
    minutes = int(task.get("minutes") or 30)
    sizes = [option["minutes"] for option in size_options(minutes)]
    weekdays = available_weekdays(profile)
    times = preferred_times(profile)

    slots: list[dict[str, Any]] = []
    for offset in range(0, SEARCH_HORIZON_DAYS + 1):
        candidate_date = from_date + timedelta(days=offset)
        if candidate_date.weekday() not in weekdays:
            continue
        for start in times:
            if not is_free(projects, candidate_date, start, minutes, skip_task_id=task.get("id")):
                continue
            slots.append(
                {
                    "date": candidate_date.isoformat(),
                    "time": start.strftime("%H:%M"),
                    "label": format_slot_label(candidate_date, start),
                    "checks": {
                        str(size): planner_check(
                            profile=profile, projects=projects, project=project,
                            task=task, target_date=candidate_date, minutes=size,
                        )
                        for size in sizes
                    },
                }
            )
            break  # One suggestion per day keeps the list readable.
        if len(slots) >= limit:
            break
    return slots


def missed_blocks(projects: Iterable[dict[str, Any]], today: date) -> list[dict[str, Any]]:
    """Blocks whose day has passed and which are still unfinished.

    This is the only trigger for Recovery Mode, alongside the creator asking for
    a lighter week themselves.
    """
    missed = []
    for project in projects:
        if project.get("status") in DORMANT_STATUSES:
            continue
        for task in project.get("tasks", []):
            if task.get("done"):
                continue
            scheduled = _parse_date(task.get("scheduledDate"))
            if scheduled and scheduled < today:
                missed.append(
                    {
                        "projectId": project["id"],
                        "projectTitle": project.get("title", ""),
                        "taskId": task["id"],
                        "title": task.get("title", ""),
                        "minutes": int(task.get("minutes") or 0),
                        "type": task.get("type", ""),
                        "scheduledDate": scheduled.isoformat(),
                        "daysLate": (today - scheduled).days,
                    }
                )
    return sorted(missed, key=lambda item: item["scheduledDate"])


def next_available_day(profile: dict[str, Any] | None, from_date: date) -> date:
    weekdays = available_weekdays(profile)
    for offset in range(0, 8):
        candidate = from_date + timedelta(days=offset)
        if candidate.weekday() in weekdays:
            return candidate
    return from_date


def build_recovery_plan(
    *,
    profile: dict[str, Any] | None,
    projects: Iterable[dict[str, Any]],
    today: date,
    max_blocks: int = 3,
) -> dict[str, Any] | None:
    """A smaller, single-day comeback plan for the work that slipped.

    Mirrors the design reference: at most three blocks, all on the next working
    day, each shrunk, totalling roughly half an hour. The streak is preserved
    unconditionally — that is the entire point of the screen, and the days the
    work was missed become "excused" so the rhythm survives the gap.
    """
    projects = list(projects)
    missed = missed_blocks(projects, today)
    if not missed:
        return None

    day = next_available_day(profile, today)
    times = preferred_times(profile)
    blocks: list[dict[str, Any]] = []
    for index, item in enumerate(missed[:max_blocks]):
        start = times[index % len(times)]
        # Space the blocks out so a single day's plan does not stack on itself.
        start = time((start.hour + index) % 24, start.minute)
        blocks.append(
            {
                "projectId": item["projectId"],
                "taskId": item["taskId"],
                "title": item["title"],
                "originalMinutes": item["minutes"],
                "minutes": lighter_minutes(item["minutes"]),
                "scheduledDate": day.isoformat(),
                "scheduledTime": start.strftime("%H:%M"),
            }
        )

    original_total = sum(item["minutes"] for item in missed[:max_blocks])
    total = sum(block["minutes"] for block in blocks)
    return {
        # Deterministic id so accepting the same plan twice is detectable.
        "id": f"recovery_{day.isoformat()}_{'_'.join(sorted(block['taskId'] for block in blocks))}",
        "day": day.isoformat(),
        "dayLabel": WEEKDAY_NAMES[day.weekday()],
        "blocks": blocks,
        "totalMinutes": total,
        "originalTotalMinutes": original_total,
        "missedCount": len(missed),
        # Every day between the earliest missed block and today is forgiven.
        "excusedDays": _excused_range(missed, today),
        "streakPreserved": True,
    }


def _excused_range(missed: list[dict[str, Any]], today: date) -> list[str]:
    earliest = min(_parse_date(item["scheduledDate"]) or today for item in missed)
    days = []
    cursor = earliest
    while cursor < today:
        days.append(cursor.isoformat())
        cursor += timedelta(days=1)
    return days


def schedule_generated_tasks(
    *,
    profile: dict[str, Any] | None,
    tasks: list[dict[str, Any]],
    today: date,
) -> list[dict[str, Any]]:
    """Turn a model's free-text day labels into real dates and times.

    The previous implementation walked a cursor forward from today and honoured
    whatever weekday the model named, so a plan could land on a day the creator
    had explicitly marked unavailable, and no block ever got a time. Here the
    model's ordering is respected but the creator's availability wins.
    """
    weekdays = available_weekdays(profile)
    times = preferred_times(profile)
    cursor = today
    used: dict[str, int] = {}
    scheduled: list[dict[str, Any]] = []

    for task in tasks:
        target = parse_weekday(task.get("day", ""))
        candidate = cursor
        if target is not None and target in weekdays:
            # Honour the model's day when the creator is actually free then.
            candidate = cursor + timedelta(days=(target - cursor.weekday()) % 7)
        else:
            candidate = next_available_day(profile, cursor)

        # Never stack more than two blocks on one day; roll forward instead.
        while used.get(candidate.isoformat(), 0) >= 2:
            candidate = next_available_day(profile, candidate + timedelta(days=1))

        index = used.get(candidate.isoformat(), 0)
        start = times[index % len(times)]
        used[candidate.isoformat()] = index + 1
        cursor = candidate
        scheduled.append(
            {
                **task,
                "scheduledDate": candidate.isoformat(),
                "scheduledTime": start.strftime("%H:%M"),
            }
        )
    return scheduled
