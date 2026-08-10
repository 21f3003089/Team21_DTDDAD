"""Shared test fixtures.

Everything here is deliberately free of AI and disk access: the service takes
``object()`` as its provider in tests, which proves the code paths under test
never reach for a model.
"""

from copy import deepcopy
from datetime import UTC, datetime, timedelta

from app.store import SEED


class MemoryStore:
    """Stand-in for JsonStore that keeps state in memory.

    Mirrors the real contract that matters: ``read`` hands back a copy so callers
    cannot mutate state behind the store's back, and ``update`` runs a synchronous
    mutation against the live state and returns its result.
    """

    def __init__(self, state: dict | None = None):
        self.state = deepcopy(state) if state is not None else deepcopy(SEED)

    async def read(self):
        return deepcopy(self.state)

    async def update(self, mutation):
        return mutation(self.state)


def project_fixture(**overrides):
    project = {
        "id": "project_one",
        "title": "Test carousel",
        "totalMinutes": 35,
        "direction": {
            "title": "Test",
            "format": "Carousel",
            "audience": "Beginners",
            "rationale": "Useful",
            "hook": "Start here",
        },
        "createdAt": "2026-08-10T09:00:00+00:00",
        "status": "active",
        "tasks": [
            {
                "id": "task_one",
                "title": "Outline",
                "minutes": 15,
                "day": "Wednesday",
                "type": "Draft",
                "done": False,
            }
        ],
    }
    project.update(overrides)
    return project


def task_fixture(task_id: str, **overrides):
    task = {
        "id": task_id,
        "title": "Block",
        "minutes": 20,
        "day": "Monday",
        "type": "Draft",
        "done": False,
        "scheduledDate": None,
        "scheduledTime": None,
    }
    task.update(overrides)
    return task


def profile_fixture(**overrides):
    profile = {
        "niche": "Personal finance",
        "level": "Beginner",
        "platform": "Instagram",
        "goal": "Publish one useful carousel every week",
        "time": "3 hours / week",
        "confidence": "Nervous but willing",
        "days": ["Tuesday", "Thursday", "Saturday"],
    }
    profile.update(overrides)
    return profile


def roadmap_fixture(**overrides):
    """A four-week roadmap with week 1 partly product-event driven.

    Week 1 task 1 is `vault`/product_event, task 2 is `publish`/product_event,
    task 3 is manual, so a single fixture covers auto-completion, ordering, and
    the manual-tasks-are-never-auto-completed rule.
    """

    def task(index, action_type, mode, status):
        return {
            "id": f"roadmap_task_{index}",
            "order": index,
            "title": f"Action {index}",
            "description": f"Description for action {index}",
            "actionType": action_type,
            "completionMode": mode,
            "estimatedMinutes": 20,
            "required": True,
            "status": status,
            "completedAt": None,
        }

    roadmap = {
        "id": "roadmap_one",
        "title": "Four weeks to a confident publish",
        "summary": "Start small and build a rhythm",
        "createdAt": "2026-08-10T09:00:00+00:00",
        "weeks": [
            {
                "id": "week_one",
                "week": 1,
                "title": "Start small",
                "outcome": "Publish one useful carousel",
                "unlocked": True,
                "tasks": [
                    task(1, "vault", "product_event", "available"),
                    task(2, "publish", "product_event", "locked"),
                    task(3, "reflect", "manual", "locked"),
                ],
            },
            *[
                {
                    "id": f"week_{number}",
                    "week": number,
                    "title": f"Week {number}",
                    "outcome": f"Outcome {number}",
                    "unlocked": False,
                    "tasks": [
                        task(number * 10 + 1, "create", "manual", "locked"),
                        task(number * 10 + 2, "publish", "product_event", "locked"),
                    ],
                }
                for number in (2, 3, 4)
            ],
        ],
    }
    roadmap.update(overrides)
    return roadmap


def iso_days_from(today, offset: int) -> str:
    return (today + timedelta(days=offset)).isoformat()


def now_iso() -> str:
    return datetime.now(UTC).isoformat()
