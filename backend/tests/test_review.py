"""The end of a four-week cycle.

The bug these guard against is a silence: before the review existed, finishing
every milestone left the app with nothing to say, and `next_action` fell all
the way through to "capture your first idea" — the empty-state prompt shown to
a brand new account.
"""

import unittest
from datetime import UTC, date, datetime, timedelta

from app.events import EventType, record_event
from app.projection import next_action
from app.review import carried_forward, cycle_review, roadmap_complete
from app.services import cycle_status
from app.store import SEED

from .fixtures import profile_fixture, roadmap_fixture


def state_with(roadmap, **overrides):
    state = {
        **{key: (list(value) if isinstance(value, list) else value) for key, value in SEED.items()},
        "rewards": {"coins": 0, "streak": 0, "badges": [], "coinHistory": [], "excusedDays": []},
        "profile": profile_fixture(),
        "roadmap": roadmap,
    }
    state.update(overrides)
    return state


def finish_every_task(roadmap):
    for week in roadmap["weeks"]:
        week["unlocked"] = True
        for task in week["tasks"]:
            task["status"] = "completed"
            task["completedAt"] = datetime.now(UTC).isoformat()
    return roadmap


def started_days_ago(days: int) -> str:
    return (datetime.now(UTC) - timedelta(days=days)).isoformat()


class RoadmapCompleteTest(unittest.TestCase):
    def test_a_fresh_roadmap_is_not_complete(self):
        self.assertFalse(roadmap_complete(roadmap_fixture()))

    def test_every_required_task_done_is_complete(self):
        self.assertTrue(roadmap_complete(finish_every_task(roadmap_fixture())))

    def test_optional_tasks_never_block_completion(self):
        roadmap = finish_every_task(roadmap_fixture())
        roadmap["weeks"][0]["tasks"][2].update({"required": False, "status": "available"})
        self.assertTrue(roadmap_complete(roadmap))

    def test_an_absent_roadmap_is_not_complete(self):
        self.assertFalse(roadmap_complete(None))
        self.assertFalse(roadmap_complete({"weeks": []}))


class CycleStatusTest(unittest.TestCase):
    def test_mid_cycle_has_nothing_to_review(self):
        status = cycle_status(state_with(roadmap_fixture(createdAt=started_days_ago(3))))
        self.assertFalse(status["roadmapComplete"])
        self.assertFalse(status["needsReview"])

    def test_finishing_the_roadmap_opens_the_review_before_day_28(self):
        roadmap = finish_every_task(roadmap_fixture(createdAt=started_days_ago(9)))
        status = cycle_status(state_with(roadmap))
        self.assertTrue(status["needsReview"])
        self.assertFalse(status["complete"], "the calendar has not run out — only the work has")

    def test_time_running_out_opens_the_review_with_work_left(self):
        status = cycle_status(state_with(roadmap_fixture(createdAt=started_days_ago(29))))
        self.assertTrue(status["needsReview"])
        self.assertFalse(status["roadmapComplete"])

    def test_finishing_the_roadmap_unsettles_the_direction(self):
        """The commitment was to the work. Once it is done, the lock has no job."""
        settled = cycle_status(state_with(roadmap_fixture(createdAt=started_days_ago(9))))
        self.assertTrue(settled["directionSettled"])
        done = cycle_status(state_with(finish_every_task(roadmap_fixture(createdAt=started_days_ago(9)))))
        self.assertFalse(done["directionSettled"])


class NextActionTest(unittest.TestCase):
    def test_a_finished_cycle_routes_to_the_review_not_to_an_empty_state(self):
        state = state_with(finish_every_task(roadmap_fixture(createdAt=started_days_ago(20))))
        action = next_action(state, today=date.today())
        self.assertEqual(action["route"], "/review")
        self.assertNotIn("Capture", action["title"])

    def test_an_unfinished_roadmap_still_points_at_the_work(self):
        state = state_with(roadmap_fixture(createdAt=started_days_ago(2)))
        self.assertNotEqual(next_action(state, today=date.today())["route"], "/review")


class CycleReviewTest(unittest.TestCase):
    def setUp(self):
        self.roadmap = finish_every_task(roadmap_fixture(createdAt=started_days_ago(20)))
        self.state = state_with(self.roadmap)
        for _ in range(2):
            record_event(self.state, EventType.PROJECT_PUBLISHED, label="Published")
        record_event(self.state, EventType.IDEA_SAVED, label="Saved an idea")
        record_event(self.state, EventType.DRAFT_CHECKED, score=84, ready=True)
        self.review = cycle_review(self.state, cycle_status(self.state))

    def test_no_review_while_the_cycle_is_still_running(self):
        state = state_with(roadmap_fixture(createdAt=started_days_ago(3)))
        self.assertIsNone(cycle_review(state, cycle_status(state)))

    def test_counts_only_what_the_creator_controlled(self):
        self.assertEqual(self.review["published"], 2)
        self.assertEqual(self.review["ideas"], 1)
        self.assertEqual(self.review["checks"], {"count": 1, "bestScore": 84})
        self.assertEqual(self.review["milestones"], {"done": 9, "total": 9})
        self.assertEqual(self.review["reason"], "finished")

    def test_work_from_before_the_cycle_is_not_counted_as_this_cycle_s(self):
        state = state_with(finish_every_task(roadmap_fixture(createdAt=started_days_ago(5))))
        state["events"] = [{
            "id": "old", "type": EventType.PROJECT_PUBLISHED,
            "at": started_days_ago(40), "payload": {},
        }]
        self.assertEqual(cycle_review(state, cycle_status(state))["published"], 0)

    def test_the_next_goal_is_scaled_from_what_actually_shipped(self):
        self.assertIn("3", self.review["suggestedGoal"], "published 2 → suggest 3, not last month's target")

    def test_a_cycle_that_shipped_nothing_is_offered_one(self):
        state = state_with(finish_every_task(roadmap_fixture(createdAt=started_days_ago(20))))
        self.assertIn("1", cycle_review(state, cycle_status(state))["suggestedGoal"])

    def test_running_out_of_time_is_a_different_ending_from_finishing(self):
        state = state_with(roadmap_fixture(createdAt=started_days_ago(30)))
        review = cycle_review(state, cycle_status(state))
        self.assertEqual(review["reason"], "time-up")
        self.assertLess(review["milestones"]["done"], review["milestones"]["total"])

    def test_badges_are_the_ones_this_cycle_earned(self):
        """A badge won months ago must not be paraded as a fresh win."""
        state = state_with(finish_every_task(roadmap_fixture(createdAt=started_days_ago(5))))
        state["events"] = [{
            "id": "old", "type": EventType.ROADMAP_WEEK_COMPLETED,
            "at": started_days_ago(60), "payload": {"week": 1},
        }]
        state["rewards"]["badges"] = ["Week in Motion"]
        self.assertEqual(cycle_review(state, cycle_status(state))["badges"], [])


class CarriedForwardTest(unittest.TestCase):
    def test_reports_what_survives_a_new_cycle(self):
        state = state_with(roadmap_fixture(), ideas=[{"id": "a"}, {"id": "b"}])
        state["projects"] = [{"id": "p", "status": "published"}, {"id": "q", "status": "active"}]
        state["rewards"].update({"coins": 120, "streak": 4, "badges": ["Week in Motion"]})
        self.assertEqual(
            carried_forward(state),
            {"coins": 120, "streak": 4, "badges": 1, "ideas": 2, "published": 1},
        )


if __name__ == "__main__":
    unittest.main()
