"""Domain events, and the rewards derived from them.

Everything the creator earns — coins, streak, badges, the weekly activity chart —
is computed here from one append-only event log. Before this existed the same
arithmetic lived in three places (the service, ``App.tsx`` and ``Ideas.tsx``) and
they drifted apart: publishing awarded +40 on the server *and* +40 again in the
browser, and clicking publish five times awarded five streak days.

Two rules keep it honest:

* Nothing outside this module writes ``rewards``. Callers record an event and the
  reward follows from it.
* Coins are a running total (they have history, and reopening a task must take
  its coins back), but the streak and the badge list are *derived* from the log
  on every change. A derived value cannot be inflated by clicking a button twice.
"""

from __future__ import annotations

from datetime import UTC, date, datetime, timedelta
from typing import Any
from uuid import uuid4


class EventType:
    IDEA_SAVED = "idea_saved"
    PLAN_CREATED = "plan_created"
    TASK_COMPLETED = "task_completed"
    TASK_REOPENED = "task_reopened"
    TASK_RESCHEDULED = "task_rescheduled"
    PRACTICE_COMPLETED = "practice_completed"
    DRAFT_CHECKED = "draft_checked"
    PROJECT_PUBLISHED = "project_published"
    RECOVERY_ACCEPTED = "recovery_accepted"
    PROFILE_COMPLETED = "profile_completed"
    ROADMAP_TASK_COMPLETED = "roadmap_task_completed"
    ROADMAP_TASK_REOPENED = "roadmap_task_reopened"
    ROADMAP_WEEK_COMPLETED = "roadmap_week_completed"
    ROADMAP_REBUILT = "roadmap_rebuilt"
    CYCLE_STARTED = "cycle_started"


# The single source of truth for "how to earn coins". The Progress screen renders
# this list from the API instead of hardcoding its own copy, which is how it came
# to advertise two rewards the backend never granted.
COIN_RULES: list[dict[str, Any]] = [
    {"event": EventType.IDEA_SAVED, "label": "Save an authentic idea", "amount": 5, "icon": "idea"},
    {"event": EventType.TASK_COMPLETED, "label": "Complete a planned block", "amount": 10, "icon": "task"},
    {"event": EventType.PRACTICE_COMPLETED, "label": "Finish private practice", "amount": 15, "icon": "practice"},
    {"event": EventType.RECOVERY_ACCEPTED, "label": "Use Recovery Mode", "amount": 20, "icon": "recovery"},
    {"event": EventType.PROJECT_PUBLISHED, "label": "Publish a project", "amount": 40, "icon": "publish"},
    {"event": EventType.PROFILE_COMPLETED, "label": "Set up your creator profile", "amount": 20, "icon": "profile"},
]

COIN_VALUES: dict[str, int] = {rule["event"]: rule["amount"] for rule in COIN_RULES}
# Reopening a completed block hands its coins back, so the balance always
# reflects work that currently stands.
COIN_VALUES[EventType.TASK_REOPENED] = -COIN_VALUES[EventType.TASK_COMPLETED]
COIN_VALUES[EventType.ROADMAP_TASK_COMPLETED] = 10
COIN_VALUES[EventType.ROADMAP_TASK_REOPENED] = -10

# Events that count as "the creator showed up today" for streak and activity.
# Rescheduling and checking a draft deliberately do not: moving a block is not
# the same as doing the work.
ACTIVITY_EVENTS = frozenset(
    {
        EventType.IDEA_SAVED,
        EventType.PLAN_CREATED,
        EventType.TASK_COMPLETED,
        EventType.PRACTICE_COMPLETED,
        EventType.PROJECT_PUBLISHED,
        EventType.RECOVERY_ACCEPTED,
        EventType.ROADMAP_TASK_COMPLETED,
    }
)

BADGE_FIRST_PUBLISH = "First Publish"
BADGE_WEEK_IN_MOTION = "Week in Motion"
BADGE_CREATOR_IN_MOTION = "Creator in Motion"
BADGE_FOUR_WEEKS_STRONG = "Four Weeks Strong"
CREATOR_IN_MOTION_COINS = 200
ROADMAP_WEEKS = 4

BADGE_LADDER: list[dict[str, Any]] = [
    {"name": BADGE_WEEK_IN_MOTION, "requirement": "Finish every required action in a roadmap week"},
    {"name": BADGE_FIRST_PUBLISH, "requirement": "Publish your first project"},
    {"name": BADGE_CREATOR_IN_MOTION, "requirement": f"Earn {CREATOR_IN_MOTION_COINS} creator coins", "coins": CREATOR_IN_MOTION_COINS},
    # The roadmap is four weeks long, so finishing it is the milestone the whole
    # product is pointed at. Without a rung here the ladder ends at a coin count
    # and an active creator is left with nothing to work towards.
    {"name": BADGE_FOUR_WEEKS_STRONG, "requirement": "Complete all four weeks of your roadmap"},
]


def _now() -> datetime:
    return datetime.now(UTC)


def event_day(event: dict[str, Any]) -> str:
    """The calendar day an event belongs to, as an ISO date string."""
    return str(event.get("at", ""))[:10]


def record_event(state: dict[str, Any], event_type: str, **payload: Any) -> dict[str, Any]:
    """Append an event and let every reward follow from it.

    Must be called inside a ``JsonStore.update`` mutation so the event and the
    data change it describes are persisted together or not at all.
    """
    return replay_event(
        state,
        {
            "id": f"event_{uuid4().hex[:12]}",
            "type": event_type,
            "at": _now().isoformat(),
            "payload": payload,
        },
    )


def replay_event(state: dict[str, Any], event: dict[str, Any]) -> dict[str, Any]:
    """Apply an event that already carries its own id and timestamp.

    Separate from :func:`record_event` so a backdated history can be replayed —
    demo seeding uses this to build a plausible past whose coins, streak, badges
    and coin history are computed by exactly the same rules as live activity,
    rather than being asserted by hand and drifting from them.
    """
    state.setdefault("events", []).append(event)
    _apply_coins(state, event)
    refresh_derived(state)
    return event


def _apply_coins(state: dict[str, Any], event: dict[str, Any]) -> None:
    amount = COIN_VALUES.get(event["type"], 0)
    if not amount:
        return
    rewards = state.setdefault("rewards", {})
    rewards["coins"] = max(0, rewards.get("coins", 0) + amount)
    rewards.setdefault("coinHistory", []).insert(
        0,
        {
            "label": event["payload"].get("label") or _default_label(event["type"]),
            "amount": amount,
            "type": event["type"],
            "at": event["at"],
        },
    )


def _default_label(event_type: str) -> str:
    for rule in COIN_RULES:
        if rule["event"] == event_type:
            return rule["label"]
    return event_type.replace("_", " ").capitalize()


def refresh_derived(state: dict[str, Any], today: date | None = None) -> None:
    """Recompute every value that is a function of the log rather than a total."""
    rewards = state.setdefault("rewards", {})
    rewards["streak"] = derive_streak(state, today)
    rewards["badges"] = derive_badges(state)


def active_days(state: dict[str, Any]) -> set[str]:
    """ISO dates on which the creator did something that counts."""
    return {
        event_day(event)
        for event in state.get("events", [])
        if event.get("type") in ACTIVITY_EVENTS and event_day(event)
    }


def excused_days(state: dict[str, Any]) -> set[str]:
    """Days a recovery plan forgave.

    This is what makes the product's promise true: "treat consistency as the
    ability to recover, not an unbroken streak". Accepting a lighter plan marks
    the days whose work was missed as excused, so the rhythm survives the gap
    instead of being reset to zero as a punishment.
    """
    return set(state.get("rewards", {}).get("excusedDays", []))


def derive_streak(state: dict[str, Any], today: date | None = None) -> int:
    """Consecutive days ending today (or yesterday) that were active or excused.

    Anchoring on yesterday as well means the streak does not appear to break the
    moment midnight passes and before the creator has had a chance to work.
    """
    anchor = today or date.today()
    counted = active_days(state) | excused_days(state)
    if not counted:
        return 0

    cursor = anchor
    if cursor.isoformat() not in counted:
        cursor = anchor - timedelta(days=1)
        if cursor.isoformat() not in counted:
            return 0

    streak = 0
    while cursor.isoformat() in counted:
        streak += 1
        cursor -= timedelta(days=1)
    return streak


def derive_badges(state: dict[str, Any]) -> list[str]:
    """Badges the log currently justifies, in ladder order.

    Derived rather than appended so a badge can never be awarded twice, and so a
    reopened task correctly takes back a badge that no longer holds.
    """
    events = state.get("events", [])
    types = {event.get("type") for event in events}
    weeks_finished = {
        event.get("payload", {}).get("week")
        for event in events
        if event.get("type") == EventType.ROADMAP_WEEK_COMPLETED
    }
    earned: list[str] = []
    if EventType.ROADMAP_WEEK_COMPLETED in types:
        earned.append(BADGE_WEEK_IN_MOTION)
    if EventType.PROJECT_PUBLISHED in types:
        earned.append(BADGE_FIRST_PUBLISH)
    if state.get("rewards", {}).get("coins", 0) >= CREATOR_IN_MOTION_COINS:
        earned.append(BADGE_CREATOR_IN_MOTION)
    if len({week for week in weeks_finished if week is not None}) >= ROADMAP_WEEKS:
        earned.append(BADGE_FOUR_WEEKS_STRONG)
    return earned


def next_badge(state: dict[str, Any]) -> dict[str, Any] | None:
    """The nearest unearned badge, with progress, for the Progress screen.

    Reads the badges the creator is actually shown rather than recomputing from
    the log, so a badge can never appear as both earned and up next.
    """
    earned = set(state.get("rewards", {}).get("badges", [])) | set(derive_badges(state))
    coins = state.get("rewards", {}).get("coins", 0)
    for badge in BADGE_LADDER:
        if badge["name"] in earned:
            continue
        entry = {"name": badge["name"], "requirement": badge["requirement"]}
        if "coins" in badge:
            entry.update({"current": coins, "target": badge["coins"]})
        return entry
    return None


def weekly_activity(state: dict[str, Any], today: date | None = None) -> list[dict[str, Any]]:
    """Counted actions per day for the last seven days, oldest first.

    Replaces the hardcoded ``[2, 4, 1, 5, 3, 6, 4]`` the Progress chart used to
    draw regardless of what the creator had actually done.
    """
    anchor = today or date.today()
    days = [anchor - timedelta(days=offset) for offset in range(6, -1, -1)]
    counts = {day.isoformat(): 0 for day in days}
    for event in state.get("events", []):
        if event.get("type") not in ACTIVITY_EVENTS:
            continue
        day = event_day(event)
        if day in counts:
            counts[day] += 1
    return [
        {"date": day.isoformat(), "weekday": day.strftime("%a"), "count": counts[day.isoformat()]}
        for day in days
    ]


def total_actions(state: dict[str, Any], since: date | None = None) -> int:
    """How many counted actions the creator has taken, optionally since a date."""
    total = 0
    for event in state.get("events", []):
        if event.get("type") not in ACTIVITY_EVENTS:
            continue
        if since and event_day(event) < since.isoformat():
            continue
        total += 1
    return total
