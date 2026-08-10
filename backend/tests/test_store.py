import json
import tempfile
import unittest
from copy import deepcopy
from datetime import date
from pathlib import Path

from app.store import SEED, JsonStore, normalize_project_schedule

from .fixtures import project_fixture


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

    def test_normalization_is_idempotent(self):
        """A second pass must report no change, or every read rewrites the file."""
        state = {"projects": [project_fixture()]}
        self.assertTrue(normalize_project_schedule(state, date(2026, 8, 10)))
        snapshot = deepcopy(state)
        self.assertFalse(normalize_project_schedule(state, date(2026, 8, 10)))
        self.assertEqual(state, snapshot)


class StoreTransactionTests(unittest.IsolatedAsyncioTestCase):
    """The whole persistence design rests on one property: a mutation that raises
    leaves the file untouched. Every service method relies on it to reject bad
    input after partially walking the state, so it deserves an explicit test."""

    async def asyncSetUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.path = Path(self.directory.name) / "db.json"
        self.store = JsonStore(self.path)

    async def asyncTearDown(self):
        self.directory.cleanup()

    async def test_failed_mutation_leaves_file_unchanged(self):
        await self.store.update(lambda state: state["ideas"].append({"id": "idea_one"}))
        before = self.path.read_bytes()

        def explode(state):
            state["ideas"].append({"id": "idea_two"})
            state["rewards"]["coins"] = 9999
            raise ValueError("rejected halfway through")

        with self.assertRaises(ValueError):
            await self.store.update(explode)

        self.assertEqual(self.path.read_bytes(), before)
        reread = await self.store.read()
        self.assertEqual([idea["id"] for idea in reread["ideas"]], ["idea_one"])
        self.assertEqual(reread["rewards"]["coins"], SEED["rewards"]["coins"])

    async def test_reset_restores_seed(self):
        await self.store.update(lambda state: state["ideas"].append({"id": "idea_one"}))
        await self.store.reset()
        self.assertEqual(await self.store.read(), deepcopy(SEED))

    async def test_write_is_valid_json_after_every_update(self):
        await self.store.update(lambda state: state.update({"focusProjectId": "project_one"}))
        self.assertEqual(json.loads(self.path.read_text())["focusProjectId"], "project_one")


if __name__ == "__main__":
    unittest.main()
