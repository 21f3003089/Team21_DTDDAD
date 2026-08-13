import unittest

from app.events import BADGE_FIRST_PUBLISH, EventType
from app.models import TaskUpdate
from app.services import (
    AlreadyPublishedError,
    CreatorService,
    NeedsCheckError,
    NotReadyError,
    complete_product_events,
    _mark_source_idea_covered,
)

from .fixtures import MemoryStore, project_fixture, roadmap_fixture

READY_CHECK = {
    "score": 88,
    "ready": True,
    "checks": {
        "hook": {"score": 90, "feedback": "Strong opening"},
        "clarity": {"score": 85, "feedback": "Clear"},
        "audienceFit": {"score": 88, "feedback": "Fits"},
        "caption": {"score": 89, "feedback": "Good"},
    },
    "suggestedRevision": "",
    "safetyNote": "",
}
UNREADY_CHECK = {**READY_CHECK, "score": 41, "ready": False, "suggestedRevision": "Sharpen the first line."}


def state_with(project_extra=None, roadmap=True):
    project = project_fixture(**(project_extra or {}))
    state = {
        "profile": None,
        "roadmap": roadmap_fixture() if roadmap else None,
        "ideas": [],
        "projects": [project],
        "practices": [],
        "actions": [],
        "events": [],
        "focusProjectId": project["id"],
        "rewards": {"coins": 0, "streak": 0, "badges": [], "coinHistory": [], "excusedDays": []},
    }
    return state


class PublishLifecycleTests(unittest.IsolatedAsyncioTestCase):
    def service(self, state):
        self.store = MemoryStore(state)
        return CreatorService(self.store, object())

    async def test_publish_requires_a_check_or_an_override(self):
        service = self.service(state_with())
        with self.assertRaises(NeedsCheckError):
            await service.publish_project("project_one")

    async def test_unready_check_blocks_until_overridden(self):
        service = self.service(state_with({"lastCheck": UNREADY_CHECK}))
        with self.assertRaises(NotReadyError):
            await service.publish_project("project_one")
        # The override is what stops an unready check from being a dead end:
        # without it, Progress is unreachable and the badge unobtainable.
        result = await service.publish_project("project_one", override=True)
        self.assertEqual(result["project"]["status"], "published")

    async def test_override_is_recorded_for_audit(self):
        service = self.service(state_with({"lastCheck": UNREADY_CHECK}))
        await service.publish_project("project_one", override=True)
        event = next(e for e in self.store.state["events"] if e["type"] == EventType.PROJECT_PUBLISHED)
        self.assertTrue(event["payload"]["override"])

    async def test_publishing_twice_is_refused(self):
        """Five clicks used to be worth +200 coins and +5 streak."""
        service = self.service(state_with({"lastCheck": READY_CHECK}))
        first = await service.publish_project("project_one")
        coins = first["rewards"]["coins"]
        with self.assertRaises(AlreadyPublishedError):
            await service.publish_project("project_one")
        self.assertEqual(self.store.state["rewards"]["coins"], coins)

    async def test_publish_awards_coins_and_the_badge_once(self):
        # Week 1's available action here is the `vault` one, so publishing
        # completes no roadmap task and the only award is the publish itself.
        service = self.service(state_with({"lastCheck": READY_CHECK}))
        result = await service.publish_project("project_one")
        self.assertEqual(result["rewards"]["coins"], 40)
        self.assertEqual(result["rewards"]["badges"].count(BADGE_FIRST_PUBLISH), 1)
        self.assertEqual(result["roadmapTaskCompleted"], [])

    async def test_publish_completes_the_product_event_roadmap_task(self):
        """The Roadmap promises `product_event` tasks are 'verified from app
        activity'. Publishing must be that verification."""
        state = state_with({"lastCheck": READY_CHECK})
        # Week 1 opens with a `vault` task; clear it so the `publish` task is next.
        state["roadmap"]["weeks"][0]["tasks"][0]["status"] = "completed"
        state["roadmap"]["weeks"][0]["tasks"][1]["status"] = "available"
        service = self.service(state)
        result = await service.publish_project("project_one")
        self.assertIn("roadmap_task_2", result["roadmapTaskCompleted"])
        self.assertEqual(result["roadmap"]["weeks"][0]["tasks"][1]["status"], "completed")

    async def test_publish_marks_the_source_idea_covered(self):
        state = state_with({"lastCheck": READY_CHECK})
        state["ideas"] = [
            {"id": "idea_one", "createdAt": "2026-08-01T00:00:00+00:00", "text": "x", "status": "active",
             "source": "creator", "analysis": {"title": "Test", "summary": "s", "type": "t", "themes": [], "possibleAngles": []}}
        ]
        service = self.service(state)
        await service.publish_project("project_one")
        self.assertEqual(self.store.state["ideas"][0]["status"], "covered")

    async def test_publish_hands_focus_to_another_active_project(self):
        state = state_with({"lastCheck": READY_CHECK})
        state["projects"].append(project_fixture(id="project_two"))
        service = self.service(state)
        result = await service.publish_project("project_one")
        self.assertEqual(result["focusProjectId"], "project_two")

    async def test_unknown_project_raises(self):
        service = self.service(state_with())
        with self.assertRaises(LookupError):
            await service.publish_project("project_missing")


class ProductEventTests(unittest.IsolatedAsyncioTestCase):
    def test_manual_tasks_are_never_auto_completed(self):
        state = state_with()
        # Make the manual `reflect` task the available one.
        for task in state["roadmap"]["weeks"][0]["tasks"]:
            task["status"] = "completed"
        state["roadmap"]["weeks"][0]["tasks"][2]["status"] = "available"
        completed = complete_product_events(state, "reflect")
        self.assertEqual(completed, [])
        self.assertEqual(state["roadmap"]["weeks"][0]["tasks"][2]["status"], "available")

    def test_locked_tasks_are_never_auto_completed(self):
        """Auto-completion must not jump the sequential unlock queue."""
        state = state_with()
        completed = complete_product_events(state, "publish")  # task 2 is locked
        self.assertEqual(completed, [])

    def test_one_event_completes_at_most_one_task(self):
        state = state_with()
        completed = complete_product_events(state, "vault")
        self.assertEqual(len(completed), 1)

    def test_no_roadmap_is_not_an_error(self):
        self.assertEqual(complete_product_events(state_with(roadmap=False), "vault"), [])


class RoadmapCheckboxTests(unittest.IsolatedAsyncioTestCase):
    async def test_product_event_tasks_accept_the_creator_s_word(self):
        """Publishing straight to YouTube is still publishing.

        Refusing the checkbox stranded anyone who did the work outside the app:
        the milestone never completed, so the week never unlocked and the cycle
        could never reach its review.
        """
        store = MemoryStore(state_with())
        service = CreatorService(store, object())
        result = await service.update_roadmap_task("roadmap_task_1", True)
        task = result["roadmap"].weeks[0].tasks[0]
        self.assertEqual(task.status, "completed")
        self.assertEqual(task.completedVia, "self", "recorded as self-reported, not refused")

    async def test_a_self_reported_milestone_unlocks_the_next_one(self):
        store = MemoryStore(state_with())
        service = CreatorService(store, object())
        result = await service.update_roadmap_task("roadmap_task_1", True)
        self.assertEqual(result["roadmap"].weeks[0].tasks[1].status, "available")

    async def test_app_observed_completion_is_recorded_as_such(self):
        state = state_with()
        complete_product_events(state, "vault")
        self.assertEqual(state["roadmap"]["weeks"][0]["tasks"][0]["completedVia"], "app")

    async def test_reopening_clears_how_it_was_completed(self):
        store = MemoryStore(state_with())
        service = CreatorService(store, object())
        await service.update_roadmap_task("roadmap_task_1", True)
        result = await service.update_roadmap_task("roadmap_task_1", False)
        self.assertIsNone(result["roadmap"].weeks[0].tasks[0].completedVia)

    async def test_ticking_still_cannot_jump_the_queue(self):
        """Trusting the creator about what they did is not the same as letting
        them skip a milestone they have not reached."""
        store = MemoryStore(state_with())
        service = CreatorService(store, object())
        with self.assertRaises(ValueError):
            await service.update_roadmap_task("roadmap_task_2", True)

    async def test_manual_tasks_still_complete_by_hand(self):
        state = state_with()
        state["roadmap"]["weeks"][0]["tasks"][0]["status"] = "completed"
        state["roadmap"]["weeks"][0]["tasks"][1]["status"] = "completed"
        state["roadmap"]["weeks"][0]["tasks"][2]["status"] = "available"
        store = MemoryStore(state)
        service = CreatorService(store, object())
        result = await service.update_roadmap_task("roadmap_task_3", True)
        self.assertEqual(result["roadmap"].weeks[0].tasks[2].status, "completed")

    async def test_finishing_a_week_unlocks_the_next_and_awards_the_badge(self):
        state = state_with()
        state["roadmap"]["weeks"][0]["tasks"][0]["status"] = "completed"
        state["roadmap"]["weeks"][0]["tasks"][1]["status"] = "completed"
        state["roadmap"]["weeks"][0]["tasks"][2]["status"] = "available"
        store = MemoryStore(state)
        service = CreatorService(store, object())
        result = await service.update_roadmap_task("roadmap_task_3", True)
        self.assertTrue(result["roadmap"].weeks[1].unlocked)
        self.assertIn("Week in Motion", result["rewards"]["badges"])


class TaskCompletionAdvancesRoadmapTests(unittest.IsolatedAsyncioTestCase):
    async def test_completing_a_publish_block_advances_the_roadmap(self):
        state = state_with()
        state["roadmap"]["weeks"][0]["tasks"][0]["status"] = "completed"
        state["roadmap"]["weeks"][0]["tasks"][1]["status"] = "available"
        state["projects"][0]["tasks"][0]["type"] = "Publish"
        store = MemoryStore(state)
        service = CreatorService(store, object())
        result = await service.update_task("project_one", "task_one", TaskUpdate(done=True))
        self.assertIn("roadmap_task_2", result["roadmapTaskCompleted"])


if __name__ == "__main__":
    unittest.main()


class IdeaProjectLinkTests(unittest.IsolatedAsyncioTestCase):
    """The return path from a published project to the idea that started it.

    This used to be a title comparison, which only matched the one generated
    direction that reuses the idea's title verbatim. Pick either of the other
    two and the idea stayed `active` for ever.
    """

    def _state(self, direction_title: str, source_idea_id: str | None):
        state = state_with()
        state["ideas"] = [{
            "id": "idea_1", "createdAt": now_iso(), "text": "note", "status": "active",
            "source": "creator",
            "analysis": {"title": "Why I stopped chasing meta builds", "summary": "s",
                         "type": "Observation", "themes": [], "possibleAngles": []},
        }]
        state["projects"][0]["direction"] = {
            "title": direction_title, "format": "Video", "audience": "a",
            "rationale": "r", "hook": "h",
        }
        state["projects"][0]["sourceIdeaId"] = source_idea_id
        return state

    def test_a_rewritten_direction_title_still_covers_the_idea(self):
        state = self._state("The mistake I made with meta builds", "idea_1")
        _mark_source_idea_covered(state, state["projects"][0])
        self.assertEqual(state["ideas"][0]["status"], "covered")

    def test_legacy_projects_still_match_on_title(self):
        """Projects created before the id existed must keep working."""
        state = self._state("Why I stopped chasing meta builds", None)
        _mark_source_idea_covered(state, state["projects"][0])
        self.assertEqual(state["ideas"][0]["status"], "covered")

    def test_a_legacy_project_with_a_rewritten_title_is_left_alone(self):
        """Documents the limit of the fallback rather than guessing wrongly."""
        state = self._state("Something else entirely", None)
        _mark_source_idea_covered(state, state["projects"][0])
        self.assertEqual(state["ideas"][0]["status"], "active")

    def test_outcomes_report_what_each_idea_became(self):
        state = self._state("Anything", "idea_1")
        state["projects"][0].update({"id": "project_1", "title": "Meta builds video", "status": "active"})
        outcomes = idea_outcomes(state)
        self.assertEqual(outcomes["idea_1"]["projectTitle"], "Meta builds video")
        self.assertEqual(outcomes["idea_1"]["status"], "active")

    def test_a_published_attempt_wins_over_a_later_one(self):
        state = self._state("Anything", "idea_1")
        state["projects"] = [
            {**state["projects"][0], "id": "p1", "title": "Published take", "status": "published"},
            {**state["projects"][0], "id": "p2", "title": "Second take", "status": "active"},
        ]
        self.assertEqual(idea_outcomes(state)["idea_1"]["projectTitle"], "Published take")

    def test_projects_without_a_source_idea_produce_no_outcome(self):
        state = self._state("Anything", None)
        self.assertEqual(idea_outcomes(state), {})
