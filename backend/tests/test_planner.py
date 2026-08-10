import unittest
from datetime import date

from pydantic import ValidationError

from app.models import TaskUpdate
from app.services import CreatorService

from .fixtures import MemoryStore, project_fixture


class TaskValidationTests(unittest.TestCase):
    def test_invalid_calendar_values_are_rejected(self):
        with self.assertRaises(ValidationError):
            TaskUpdate(scheduledDate="2026-02-30")
        with self.assertRaises(ValidationError):
            TaskUpdate(scheduledTime="25:00")


class PlannerMutationTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.store = MemoryStore()
        # object() as the provider: any AI call in these paths would raise.
        self.service = CreatorService(self.store, object())
        await self.store.update(lambda state: state["projects"].append(project_fixture()))

    async def test_reschedule_preserves_rewards_and_other_fields(self):
        before = await self.store.read()
        result = await self.service.update_task(
            "project_one", "task_one", TaskUpdate(scheduledDate="2026-08-14", scheduledTime="18:30")
        )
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
