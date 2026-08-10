#!/usr/bin/env python3
"""Populate the dev store with a coherent demo creator.

Run against a running dev stack:

    docker compose -f compose.dev.yaml exec backend python /app/backend/../scripts/seed_demo.py
    # or, from the repo root with the backend on :4173
    python scripts/seed_demo.py

Requires ``ENABLE_DEV_SEED=true`` on the backend (set for the dev compose stack
only), because it writes through ``POST /api/dev/seed``.

Everything is anchored to *today*, so the demo never goes stale: the overdue
block is always genuinely overdue, upcoming blocks always land on the creator's
available days, and the streak always runs up to now.

Rewards are not written by hand. The event history below is replayed through
``app.events``, so coins, streak, badges and coin history are produced by the
same code that runs in production. A seed that asserted "190 coins" directly
would drift the moment a reward rule changed; this one cannot.
"""

from __future__ import annotations

import json
import os
import sys
from datetime import UTC, date, datetime, time, timedelta
from pathlib import Path

BACKEND = Path(__file__).resolve().parents[1] / "backend"
sys.path.insert(0, str(BACKEND))

import httpx  # noqa: E402  (after sys.path setup)

from app.events import EventType, replay_event  # noqa: E402

BASE_URL = os.environ.get("SEED_BASE_URL", "http://127.0.0.1:4173")
USERNAME = os.environ.get("AUTH_USERNAME", "creator")
PASSWORD = os.environ.get("AUTH_PASSWORD", "creator-compass")

TODAY = date.today()
# The demo creator works Tuesdays, Thursdays and Saturdays.
WORKING_WEEKDAYS = (1, 3, 5)


def day(offset: int) -> str:
    return (TODAY + timedelta(days=offset)).isoformat()


def at(offset: int, hour: int = 19, minute: int = 0) -> str:
    """A timestamp `offset` days from today, for the event history."""
    moment = datetime.combine(TODAY + timedelta(days=offset), time(hour, minute), tzinfo=UTC)
    return moment.isoformat()


def next_working_day(offset: int) -> str:
    """The first available working day at or after `offset` days from today."""
    cursor = TODAY + timedelta(days=offset)
    for _ in range(8):
        if cursor.weekday() in WORKING_WEEKDAYS:
            return cursor.isoformat()
        cursor += timedelta(days=1)
    return cursor.isoformat()


def previous_working_day(offset: int) -> str:
    cursor = TODAY + timedelta(days=offset)
    for _ in range(8):
        if cursor.weekday() in WORKING_WEEKDAYS:
            return cursor.isoformat()
        cursor -= timedelta(days=1)
    return cursor.isoformat()


# --------------------------------------------------------------------- profile

PROFILE = {
    "niche": "Personal finance for first-time earners",
    "level": "Beginner",
    "platform": "Instagram",
    "goal": "Publish 4 useful carousels in 4 weeks",
    "time": "3 hours / week",
    "confidence": "Nervous, but ready",
    "days": ["Tue", "Thu", "Sat"],
}


# --------------------------------------------------------------------- roadmap

def roadmap_task(task_id, order, title, description, action_type, mode, minutes, status, completed_offset=None):
    return {
        "id": task_id,
        "order": order,
        "title": title,
        "description": description,
        "actionType": action_type,
        "completionMode": mode,
        "estimatedMinutes": minutes,
        "required": True,
        "status": status,
        "completedAt": at(completed_offset) if completed_offset is not None else None,
        "scheduledFor": None,
        "scheduledTime": None,
    }


ROADMAP = {
    "id": "roadmap_demo",
    "title": "Four weeks to a confident publish",
    "summary": "Start with one honest observation, shape it into something useful, and build a rhythm you can keep.",
    "createdAt": at(-11, 9),
    "weeks": [
        {
            "id": "week_1",
            "week": 1,
            "title": "Start small",
            "outcome": "Capture an authentic idea and publish a useful carousel.",
            "unlocked": True,
            "tasks": [
                roadmap_task("rt_1_1", 1, "Set up your creator profile",
                             "Tell Creator Compass your niche, goal and the time you actually have.",
                             "profile", "product_event", 10, "completed", -11),
                roadmap_task("rt_1_2", 2, "Save your first real observation",
                             "Something you noticed, were asked, or got wrong. It does not need to be polished.",
                             "vault", "product_event", 10, "completed", -11),
                roadmap_task("rt_1_3", 3, "Turn one idea into a production plan",
                             "Pick a direction and let the planner fit it around your week.",
                             "ideation", "product_event", 15, "completed", -10),
                roadmap_task("rt_1_4", 4, "Publish your first carousel",
                             "Run the pre-publish check, then post it. Done is the goal, not perfect.",
                             "publish", "product_event", 20, "completed", -4),
            ],
        },
        {
            "id": "week_2",
            "week": 2,
            "title": "Practice your hook",
            "outcome": "Make the first three seconds work without rewriting everything.",
            "unlocked": True,
            "tasks": [
                roadmap_task("rt_2_1", 1, "Rehearse an opening out loud",
                             "One private take. No one else hears it.",
                             "practice", "product_event", 15, "completed", -5),
                roadmap_task("rt_2_2", 2, "Draft the next carousel",
                             "Write the five slides before worrying about design.",
                             "create", "product_event", 30, "available"),
                roadmap_task("rt_2_3", 3, "Note what felt different this week",
                             "Two lines is enough. This is for you, not an audience.",
                             "reflect", "manual", 10, "locked"),
            ],
        },
        {
            "id": "week_3",
            "week": 3,
            "title": "Build a rhythm",
            "outcome": "Publish twice without the week falling apart.",
            "unlocked": False,
            "tasks": [
                roadmap_task("rt_3_1", 1, "Plan two posts at once",
                             "Batch the research so the second one costs less.",
                             "ideation", "product_event", 25, "locked"),
                roadmap_task("rt_3_2", 2, "Publish the second carousel",
                             "Same process, less hesitation.",
                             "publish", "product_event", 20, "locked"),
            ],
        },
        {
            "id": "week_4",
            "week": 4,
            "title": "Review and adapt",
            "outcome": "Decide what to keep doing, based on what you controlled.",
            "unlocked": False,
            "tasks": [
                roadmap_task("rt_4_1", 1, "Review your four weeks of actions",
                             "Look at what you finished, not at who watched.",
                             "review", "manual", 20, "locked"),
                roadmap_task("rt_4_2", 2, "Publish your last carousel of the cycle",
                             "Then set the next four-week goal.",
                             "publish", "product_event", 20, "locked"),
            ],
        },
    ],
}


# ----------------------------------------------------------------------- ideas

def idea(idea_id, offset, text, title, summary, kind, themes, angles, status="active", source="creator"):
    return {
        "id": idea_id,
        "createdAt": at(offset, 9),
        "text": text,
        "image": None,
        "status": status,
        "source": source,
        "analysis": {"title": title, "summary": summary, "type": kind, "themes": themes, "possibleAngles": angles},
    }


IDEAS = [
    idea("idea_today", 0,
         "A friend asked me today whether they should start investing before clearing their credit card. I had a real answer.",
         "Invest first or clear debt first?",
         "A question you have already answered out loud once — that usually means it is worth posting.",
         "Question", ["Debt", "Beginner", "Decision"],
         ["Show the interest-rate comparison", "Tell the story of the conversation"]),
    idea("idea_pulse", -3,
         "Platform opportunity: Tax-season explainers\nWhy it fits: Your audience is filing for the first time.\nSuggested angle: One deduction people miss, explained in five slides.",
         "Tax-season explainers",
         "One deduction people miss, explained in five slides.",
         "Platform opportunity", ["Tax", "Platform Pulse"],
         ["One deduction people miss, explained in five slides"],
         source="platform_pulse"),
    idea("idea_covered", -11,
         "People keep asking me how I track spending without a spreadsheet. I have used three apps and none of them stuck.",
         "Tracking spending without spreadsheets",
         "A recurring question worth a beginner-friendly answer.",
         "Observation", ["Budgeting", "Beginner", "Tools"],
         ["Compare the three apps honestly", "Show the envelope method on paper"],
         status="covered"),
]


# -------------------------------------------------------------------- projects

def task(task_id, title, minutes, weekday, kind, done, scheduled_date, scheduled_time, **extra):
    return {
        "id": task_id,
        "title": title,
        "minutes": minutes,
        "day": weekday,
        "type": kind,
        "done": done,
        "scheduledDate": scheduled_date,
        "scheduledTime": scheduled_time,
        "originalMinutes": extra.get("originalMinutes"),
        "completedAt": at(extra["completedOffset"]) if "completedOffset" in extra else None,
    }


PUBLISHED_PROJECT = {
    "id": "project_published",
    "title": "Tracking spending without spreadsheets",
    "totalMinutes": 75,
    "direction": {
        "title": "Tracking spending without spreadsheets",
        "format": "5-slide carousel",
        "audience": "First-time earners who bounced off budgeting apps",
        "rationale": "Answers a question your audience already asks you directly.",
        "hook": "You do not need a spreadsheet to know where your money goes.",
    },
    "createdAt": at(-10, 9),
    "status": "published",
    "publishTarget": day(-4),
    "publishedAt": at(-4, 20),
    "draft": (
        "You do not need a spreadsheet to know where your money goes.\n\n"
        "I tried three apps in a year. Two of them I stopped opening within a fortnight. "
        "What finally stuck was smaller than any of them: one number, checked once a week.\n\n"
        "Here is the version that survived."
    ),
    "lastCheck": {
        "score": 84,
        "ready": True,
        "checks": {
            "hook": {"score": 88, "feedback": "Opens on the reader's objection, which earns the next line."},
            "clarity": {"score": 82, "feedback": "The three-apps detail is concrete. Keep it."},
            "audienceFit": {"score": 86, "feedback": "Matches first-time earners who have already tried and quit."},
            "caption": {"score": 79, "feedback": "Ends without a question. One would invite replies."},
        },
        "suggestedRevision": "",
        "safetyNote": "General guidance only — this is not financial advice for any individual's situation.",
    },
    "lastCheckAt": at(-4, 19),
    "tasks": [
        task("pt_1", "Research 3 essential points", 20, "Tuesday", "Research", True, day(-10), "19:00", completedOffset=-10),
        task("pt_2", "Write the 5-slide outline", 20, "Thursday", "Draft", True, day(-9), "19:00", completedOffset=-9),
        task("pt_3", "Practice the opening hook", 15, "Saturday", "Record", True, day(-7), "10:00", completedOffset=-7),
        task("pt_4", "Write the caption", 10, "Saturday", "Draft", True, day(-6), "18:00", completedOffset=-6),
        task("pt_5", "Design, check, and post", 20, "Saturday", "Publish", True, day(-4), "18:00", completedOffset=-4),
    ],
}

ACTIVE_PROJECT = {
    "id": "project_active",
    "title": "Invest first or clear debt first?",
    "totalMinutes": 90,
    "direction": {
        "title": "Invest first or clear debt first?",
        "format": "5-slide carousel",
        "audience": "First-time earners carrying a card balance",
        "rationale": "You have already answered this out loud once, which is the strongest signal an idea is worth posting.",
        "hook": "Your credit card is beating the market. Quietly.",
    },
    "createdAt": at(-3, 9),
    "status": "active",
    "publishTarget": next_working_day(6),
    "draft": (
        "Your credit card is beating the market. Quietly.\n\n"
        "A friend asked me this week whether to start investing or clear their card first. "
        "I gave them a number instead of an opinion.\n\n"
        "[continue — the comparison goes here]"
    ),
    "draftUpdatedAt": at(-1, 20),
    "lastCheck": {
        "score": 58,
        "ready": False,
        "checks": {
            "hook": {"score": 81, "feedback": "Strong and specific. The word 'quietly' is doing real work."},
            "clarity": {"score": 44, "feedback": "The draft stops before the comparison it promises. The reader is left holding the setup."},
            "audienceFit": {"score": 72, "feedback": "Right reader, but assumes they know what an interest rate comparison is."},
            "caption": {"score": 35, "feedback": "No caption yet, and no closing question to invite replies."},
        },
        "suggestedRevision": (
            "Your credit card is beating the market. Quietly.\n\n"
            "A friend asked me this week whether to start investing or clear their card first. "
            "I gave them a number instead of an opinion: their card charges 42% a year. "
            "A good index fund has historically returned about 12%.\n\n"
            "Clearing the card is a guaranteed 42% return. Nothing in the market offers that.\n\n"
            "Have you been putting one off for the other?"
        ),
        "safetyNote": "Rates vary by lender and country — check your own statement before quoting a figure.",
    },
    "lastCheckAt": at(-1, 20),
    "tasks": [
        task("at_1", "Pull the real interest-rate numbers", 20, "Tuesday", "Research", True, day(-3), "19:00", completedOffset=-3),
        task("at_8", "Sketch the comparison on paper", 10, "Tuesday", "Research", True, day(-1), "19:00", completedOffset=-1),
        # Overdue and unfinished: this is what opens Recovery Mode.
        task("at_2", "Write the 5-slide outline", 20, "Thursday", "Draft", False, previous_working_day(-1), "19:00"),
        # Four blocks on one day, so the month cell shows its "+N more" overflow.
        # The 21:00 one is deliberate: the week grid used to drop anything that
        # did not fall on an even two-hour slot.
        task("at_3", "Design slides 1 and 2", 15, "Saturday", "Create", False, next_working_day(1), "21:00"),
        task("at_4", "Design slides 3 to 5", 15, "Saturday", "Create", False, next_working_day(1), "09:00"),
        task("at_5", "Write the caption", 10, "Saturday", "Draft", False, next_working_day(1), "10:00"),
        task("at_6", "Run the pre-publish check", 10, "Saturday", "Review", False, next_working_day(1), "11:00"),
        # A second populated day, so the seven-day runway is not one busy day
        # surrounded by empties.
        task("at_9", "Post it and reply to the first comments", 15, "Thursday", "Publish", False, next_working_day(3), "19:00"),
        # Left loose so the unscheduled tray has something in it.
        task("at_7", "Practice the opening out loud", 15, "Saturday", "Record", False, None, None),
    ],
}

PAUSED_PROJECT = {
    "id": "project_paused",
    "title": "The 50/30/20 rule, honestly",
    "totalMinutes": 60,
    "direction": {
        "title": "The 50/30/20 rule, honestly",
        "format": "Carousel",
        "audience": "People who have heard the rule and cannot make it fit",
        "rationale": "A popular framework that quietly assumes a salary most first-time earners do not have yet.",
        "hook": "The 50/30/20 rule assumes a salary you might not have yet.",
    },
    "createdAt": at(-6, 9),
    "status": "paused",
    "publishTarget": None,
    "draft": "",
    "tasks": [
        task("pp_1", "Find three real budgets to test it against", 25, "Tuesday", "Research", True, day(-2), "19:00", completedOffset=-2),
        task("pp_2", "Draft the counter-argument", 20, "Thursday", "Draft", False, None, None),
        task("pp_3", "Design and post", 15, "Saturday", "Publish", False, None, None),
    ],
}


# ------------------------------------------------------------------- practices

PRACTICES = [
    {
        "id": "practice_demo",
        "createdAt": at(-5, 19),
        "projectId": "project_published",
        "feedback": {
            "score": 72,
            "transcript": (
                "Okay so, um, today I want to talk about how I track my spending, and honestly "
                "I tried a bunch of apps and none of them really worked for me, so here's what "
                "I actually do now."
            ),
            "strengths": [
                "Your voice sounds like a real person talking, not a script being read.",
                "You got to the useful part within ten seconds.",
            ],
            "improvements": [
                "Two filler words in the first sentence. Try starting on the sentence after 'okay so'.",
            ],
            "nextTakePrompt": "Run it again and open directly on 'I tried a bunch of apps and none of them stuck.'",
        },
    }
]


# --------------------------------------------------------------- event history

def event(event_id: str, event_type: str, offset: int, hour: int = 19, **payload):
    return {"id": event_id, "type": event_type, "at": at(offset, hour), "payload": payload}


# Chronological. Replayed through app.events so the rewards are computed, not asserted.
# Note the deliberate gap at day -8: it is bridged by the recovery accepted on
# day -7, which is what keeps the streak unbroken and demonstrates the product's
# central promise — consistency is the ability to recover, not an unbroken run.
EVENT_HISTORY = [
    event("ev_01", EventType.PROFILE_COMPLETED, -11, 9, label="Creator profile completed"),
    event("ev_02", EventType.ROADMAP_TASK_COMPLETED, -11, 9, taskId="rt_1_1", label="Set up your creator profile"),
    event("ev_03", EventType.IDEA_SAVED, -11, 10, ideaId="idea_covered", label="Saved idea: Tracking spending without spreadsheets"),
    event("ev_04", EventType.ROADMAP_TASK_COMPLETED, -11, 10, taskId="rt_1_2", label="Save your first real observation"),
    event("ev_05", EventType.PLAN_CREATED, -10, 9, projectId="project_published", label="Started project: Tracking spending without spreadsheets"),
    event("ev_06", EventType.ROADMAP_TASK_COMPLETED, -10, 9, taskId="rt_1_3", label="Turn one idea into a production plan"),
    event("ev_07", EventType.TASK_COMPLETED, -10, 19, projectId="project_published", taskId="pt_1", label="Research 3 essential points"),
    event("ev_08", EventType.TASK_COMPLETED, -9, 19, projectId="project_published", taskId="pt_2", label="Write the 5-slide outline"),
    # day -8: nothing. Life happened.
    event("ev_09", EventType.RECOVERY_ACCEPTED, -7, 9, planId="recovery_demo_history", blocks=1, label="Took a lighter comeback plan"),
    event("ev_10", EventType.TASK_COMPLETED, -7, 10, projectId="project_published", taskId="pt_3", label="Practice the opening hook"),
    event("ev_10b", EventType.TASK_COMPLETED, -6, 18, projectId="project_published", taskId="pt_4", label="Write the caption"),
    event("ev_11", EventType.PRACTICE_COMPLETED, -5, 19, practiceId="practice_demo", projectId="project_published", label="Finished a practice take"),
    event("ev_12", EventType.ROADMAP_TASK_COMPLETED, -5, 19, taskId="rt_2_1", label="Rehearse an opening out loud"),
    event("ev_13", EventType.DRAFT_CHECKED, -4, 19, projectId="project_published", score=84, ready=True),
    event("ev_14", EventType.TASK_COMPLETED, -4, 18, projectId="project_published", taskId="pt_5", label="Design, check, and post"),
    event("ev_15", EventType.PROJECT_PUBLISHED, -4, 20, projectId="project_published", override=False, label="Published: Tracking spending without spreadsheets"),
    event("ev_16", EventType.ROADMAP_TASK_COMPLETED, -4, 20, taskId="rt_1_4", label="Publish your first carousel"),
    event("ev_17", EventType.ROADMAP_WEEK_COMPLETED, -4, 20, weekId="week_1", week=1, label="Finished week 1"),
    event("ev_18", EventType.IDEA_SAVED, -3, 9, ideaId="idea_pulse", label="Saved opportunity: Tax-season explainers"),
    event("ev_19", EventType.PLAN_CREATED, -3, 9, projectId="project_active", label="Started project: Invest first or clear debt first?"),
    event("ev_20", EventType.TASK_COMPLETED, -3, 19, projectId="project_active", taskId="at_1", label="Pull the real interest-rate numbers"),
    event("ev_21", EventType.TASK_RESCHEDULED, -2, 20, projectId="project_active", taskId="at_3"),
    event("ev_22", EventType.TASK_COMPLETED, -2, 19, projectId="project_paused", taskId="pp_1", label="Find three real budgets to test it against"),
    event("ev_23", EventType.DRAFT_CHECKED, -1, 20, projectId="project_active", score=58, ready=False),
    event("ev_24", EventType.TASK_COMPLETED, -1, 19, projectId="project_active", taskId="at_8", label="Sketch the comparison on paper"),
    event("ev_25", EventType.IDEA_SAVED, 0, 9, ideaId="idea_today", label="Saved idea: Invest first or clear debt first?"),
]


def build_state() -> dict:
    state = {
        "profile": PROFILE,
        "roadmap": ROADMAP,
        "ideas": IDEAS,
        "projects": [ACTIVE_PROJECT, PUBLISHED_PROJECT, PAUSED_PROJECT],
        "practices": PRACTICES,
        "actions": [],
        "events": [],
        "focusProjectId": "project_active",
        "rewards": {"coins": 0, "streak": 0, "badges": [], "coinHistory": [], "excusedDays": []},
    }
    # The day the work slipped, forgiven by the recovery accepted the next day.
    state["rewards"]["excusedDays"] = [day(-8)]
    for record in EVENT_HISTORY:
        replay_event(state, record)
    return state


def main() -> int:
    state = build_state()
    rewards = state["rewards"]

    with httpx.Client(base_url=BASE_URL, timeout=30.0) as client:
        login = client.post("/api/auth/login", json={"username": USERNAME, "password": PASSWORD})
        if login.status_code != 200:
            print(f"login failed ({login.status_code}). Check AUTH_USERNAME / AUTH_PASSWORD.", file=sys.stderr)
            return 1

        response = client.post("/api/dev/seed", json={"reset": True, **state})
        if response.status_code == 404:
            print("POST /api/dev/seed returned 404 — set ENABLE_DEV_SEED=true on the backend.", file=sys.stderr)
            return 1
        if response.status_code != 200:
            print(f"seed failed ({response.status_code}): {response.text[:400]}", file=sys.stderr)
            return 1

        verify = client.get("/api/state").json()

    print("Seeded the demo creator.\n")
    print(f"  coins      {rewards['coins']}")
    print(f"  streak     {rewards['streak']} days  (day {day(-8)} excused by Recovery Mode)")
    print(f"  badges     {', '.join(rewards['badges']) or 'none'}")
    print(f"  next badge {(verify.get('nextBadge') or {}).get('name', 'none')}")
    print(f"  actions    {verify.get('totalActions')} counted")
    print(f"  projects   1 active, 1 published, 1 paused")
    print(f"  next up    {(verify.get('nextAction') or {}).get('title', 'none')}")
    print("\nReady to demo: Recovery Mode has one overdue block, the Planner has a loose")
    print("block and a 21:00 block, and the active project's pre-publish check is not ready")
    print("so 'Publish anyway' is on screen.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
