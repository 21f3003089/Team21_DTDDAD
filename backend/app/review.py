"""What actually happened in a four-week cycle.

The cycle is the product's unit of commitment, so it needs an ending. Without
one the app simply ran out of roadmap and fell back to "capture your first
idea" — telling a creator who had just finished four weeks of work to start
over as though nothing had happened.

Everything here is read out of the event log rather than stored, for the same
reason coins and badges are: a number the app asserts about your effort is a
number it can get wrong. Nothing in this module calls a model or writes to the
store, so the review is instant and identical every time it is asked for.

The measurements are deliberately all things the creator controls — days
worked, milestones finished, drafts checked, pieces published. Views and
followers are absent by design.
"""

from __future__ import annotations

from datetime import date, datetime
from typing import Any

from .events import COIN_VALUES, EventType, derive_badges
from .themes import PLATFORM_FORMAT, PLATFORM_FORMAT_ONE

# The event types that mean "this creator did something today". Reopening a
# task or rebuilding a roadmap is housekeeping, not work, so neither counts.
WORK_EVENTS = frozenset({
    EventType.IDEA_SAVED,
    EventType.PLAN_CREATED,
    EventType.TASK_COMPLETED,
    EventType.PRACTICE_COMPLETED,
    EventType.DRAFT_CHECKED,
    EventType.PROJECT_PUBLISHED,
    EventType.ROADMAP_TASK_COMPLETED,
})


def week_is_complete(week: dict[str, Any]) -> bool:
    """Every required task in the week is done. Optional tasks never block."""
    return all(
        task.get("status") == "completed"
        for task in week.get("tasks", [])
        if task.get("required", True)
    )


def roadmap_complete(roadmap: dict[str, Any] | None) -> bool:
    """All four weeks finished — which can happen before day 28, and should."""
    weeks = (roadmap or {}).get("weeks") or []
    return bool(weeks) and all(week_is_complete(week) for week in weeks)


def _milestone_counts(roadmap: dict[str, Any] | None) -> tuple[int, int]:
    tasks = [task for week in (roadmap or {}).get("weeks", []) for task in week.get("tasks", [])]
    required = [task for task in tasks if task.get("required", True)]
    return sum(1 for task in required if task.get("status") == "completed"), len(required)


def _since(state: dict[str, Any], started: str) -> list[dict[str, Any]]:
    return [event for event in state.get("events", []) if str(event.get("at", "")) >= started]


def _badges_earned(state: dict[str, Any], started: str) -> list[str]:
    """Badges this cycle produced, not every badge on the shelf.

    Derived by replaying the ladder against the log as it stood before the
    cycle began and diffing, so a badge earned months ago is not paraded as a
    fresh win.
    """
    prior = [event for event in state.get("events", []) if str(event.get("at", "")) < started]
    prior_coins = sum(COIN_VALUES.get(event.get("type"), 0) for event in prior)
    before = set(derive_badges({"events": prior, "rewards": {"coins": prior_coins}}))
    # Both sides are derived from the log rather than read from stored rewards,
    # so the two halves of the diff can never be computed from different truths.
    return [badge for badge in derive_badges(state) if badge not in before]


def _days_worked(events: list[dict[str, Any]]) -> int:
    return len({
        str(event.get("at", ""))[:10]
        for event in events
        if event.get("type") in WORK_EVENTS and event.get("at")
    })


def _days_planned(profile: dict[str, Any], started: str, cycle_days: int, today: date | None) -> int:
    """Working days the creator said they had, over the part of the cycle they lived.

    Scaled to elapsed time rather than the full four weeks, so ending a cycle on
    day 9 is not scored against a month of intentions.
    """
    chosen = len(profile.get("days") or [])
    if not chosen:
        return 0
    try:
        start_date = datetime.fromisoformat(started).date()
    except ValueError:
        return chosen * (cycle_days // 7)
    elapsed = ((today or date.today()) - start_date).days + 1
    weeks = max(1, min(cycle_days, elapsed) / 7)
    return round(chosen * weeks)


def _scores(records: list[dict[str, Any]], key: str) -> int | None:
    scores = [record[key] for record in records if isinstance(record.get(key), (int, float))]
    return round(max(scores)) if scores else None


def _next_goal(profile: dict[str, Any], published: int) -> str:
    """A target scaled from what the creator actually shipped, not from ambition.

    Someone who published twice is offered three, not the same four they missed.
    The suggestion is editable — this is a starting point for the conversation,
    not a verdict.
    """
    niche = profile.get("niche") or "your topic"
    platform = profile.get("platform") or "Instagram"
    plural = PLATFORM_FORMAT.get(platform, "posts")
    single = PLATFORM_FORMAT_ONE.get(platform, "post")
    if published <= 0:
        return f"Publish 1 {single} about {niche} this month"
    target = published + 1
    return f"Publish {target} {plural} about {niche} this month"


def cycle_review(
    state: dict[str, Any],
    cycle: dict[str, Any] | None,
    today: date | None = None,
) -> dict[str, Any] | None:
    """The closing summary of the current cycle, or None if it is still running.

    Returned only when there is something to close: the roadmap is finished, or
    the four weeks are up. Anything else and the creator is mid-cycle, where a
    retrospective would just be noise.
    """
    roadmap = state.get("roadmap")
    if not roadmap or not cycle:
        return None

    finished = roadmap_complete(roadmap)
    time_up = bool(cycle.get("complete"))
    if not finished and not time_up:
        return None

    started = str(cycle.get("startedAt", ""))
    profile = state.get("profile") or {}
    events = _since(state, started)
    weeks = roadmap.get("weeks") or []
    done, total = _milestone_counts(roadmap)
    published = sum(1 for event in events if event.get("type") == EventType.PROJECT_PUBLISHED)
    practices = [record for record in state.get("practices", []) if str(record.get("createdAt", "")) >= started]
    checks = [
        event.get("payload", {})
        for event in events
        if event.get("type") == EventType.DRAFT_CHECKED
    ]

    return {
        "cycleNumber": cycle.get("cycleNumber", 1),
        # Finishing early is the better outcome, so it is named first.
        "reason": "finished" if finished else "time-up",
        "title": roadmap.get("title", ""),
        "goal": profile.get("goal", ""),
        "niche": profile.get("niche", ""),
        "platform": profile.get("platform", ""),
        "startedAt": started,
        "endsAt": cycle.get("endsAt", ""),
        "dayOfCycle": cycle.get("dayOfCycle", 0),
        "milestones": {"done": done, "total": total},
        "weeks": {"done": sum(1 for week in weeks if week_is_complete(week)), "total": len(weeks)},
        "published": published,
        "ideas": sum(1 for event in events if event.get("type") == EventType.IDEA_SAVED),
        "practices": {
            "count": len(practices),
            "bestScore": _scores([record.get("feedback") or {} for record in practices], "score"),
        },
        "checks": {"count": len(checks), "bestScore": _scores(checks, "score")},
        "days": {
            "worked": _days_worked(events),
            "planned": _days_planned(profile, started, int(cycle.get("cycleDays") or 28), today),
        },
        "coins": sum(COIN_VALUES.get(event.get("type"), 0) for event in events),
        "badges": _badges_earned(state, started),
        "suggestedGoal": _next_goal(profile, published),
    }


def carried_forward(state: dict[str, Any]) -> dict[str, int]:
    """What survives into the next cycle, counted so the promise is checkable.

    Starting a new cycle is the one irreversible-feeling action in the app. It
    is not actually destructive — nothing is deleted — but saying so is worth
    less than showing the numbers that will still be there afterwards.
    """
    return {
        "coins": int(state.get("rewards", {}).get("coins", 0)),
        "streak": int(state.get("rewards", {}).get("streak", 0)),
        "badges": len(state.get("rewards", {}).get("badges", [])),
        "ideas": len(state.get("ideas", [])),
        "published": sum(1 for project in state.get("projects", []) if project.get("status") == "published"),
    }
