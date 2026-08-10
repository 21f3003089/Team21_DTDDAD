import unittest
from copy import deepcopy
from datetime import date

from pydantic import ValidationError

from app.models import ProjectUpdate, TaskUpdate
from app.services import CreatorService
from app.store import SEED, normalize_project_schedule


def project_fixture():
    return {
        "id": "project_one",
        "title": "Test carousel",
        "totalMinutes": 35,
        "direction": {"title": "Test", "format": "Carousel", "audience": "Beginners", "rationale": "Useful", "hook": "Start here"},
        "createdAt": "2026-08-10T09:00:00+00:00",
        "status": "active",
        "tasks": [{"id": "task_one", "title": "Outline", "minutes": 15, "day": "Wednesday", "type": "Draft", "done": False}],
    }


class ScheduleNormalizationTests(unittest.TestCase):
    def test_legacy_weekday_becomes_next_matching_date(self):
        state = {"projects": [project_fixture()]}
        self.assertTrue(normalize_project_schedule(state, date(2026, 8, 10)))
        task = state["projects"][0]["tasks"][0]
        self.assertEqual(task["scheduledDate"], "2026-08-12")
        self.assertIsNone(task["scheduledTime"])
        self.assertEqual(state["projects"][0]["publishTarget"], "2026-08-12")

    def test_unrecognized_legacy_day_remains_unscheduled(self):
        state = {"projects": [project_fixture()]}
        state["projects"][0]["tasks"][0]["day"] = "When ready"
        normalize_project_schedule(state, date(2026, 8, 10))
        self.assertIsNone(state["projects"][0]["tasks"][0]["scheduledDate"])

    def test_invalid_calendar_values_are_rejected(self):
        with self.assertRaises(ValidationError):
            TaskUpdate(scheduledDate="2026-02-30")
        with self.assertRaises(ValidationError):
            TaskUpdate(scheduledTime="25:00")


class PlannerMutationTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        class MemoryStore:
            def __init__(self):
                self.state = deepcopy(SEED)

            async def read(self):
                return deepcopy(self.state)

            async def update(self, mutation):
                return mutation(self.state)

        self.store = MemoryStore()
        self.service = CreatorService(self.store, object())
        await self.store.update(lambda state: state["projects"].append(project_fixture()))

    async def test_reschedule_preserves_rewards_and_other_fields(self):
        before = await self.store.read()
        result = await self.service.update_task("project_one", "task_one", TaskUpdate(scheduledDate="2026-08-14", scheduledTime="18:30"))
        self.assertEqual(result["project"]["tasks"][0]["scheduledDate"], "2026-08-14")
        self.assertEqual(result["project"]["tasks"][0]["scheduledTime"], "18:30")
        self.assertEqual(result["project"]["title"], "Test carousel")
        self.assertEqual(result["rewards"], before["rewards"])

    async def test_completion_awards_once_and_can_reopen(self):
        completed = await self.service.update_task("project_one", "task_one", TaskUpdate(done=True))
        coins = completed["rewards"]["coins"]
        unchanged = await self.service.update_task("project_one", "task_one", TaskUpdate(done=True))
        self.assertEqual(unchanged["rewards"]["coins"], coins)
        reopened = await self.service.update_task("project_one", "task_one", TaskUpdate(done=False))
        self.assertFalse(reopened["project"]["tasks"][0]["done"])

    async def test_publish_target_update(self):
        result = await self.service.update_project("project_one", None, None, date(2026, 8, 21), True)
        self.assertEqual(result["project"]["publishTarget"], "2026-08-21")

    async def test_missing_task_raises(self):
        with self.assertRaises(LookupError):
            await self.service.update_task("project_one", "missing", TaskUpdate(done=True))


if __name__ == "__main__":
    unittest.main()
