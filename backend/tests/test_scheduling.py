import unittest
from datetime import date, time

from app.scheduling import (
    available_weekdays,
    build_recovery_plan,
    daily_capacity_minutes,
    lighter_minutes,
    missed_blocks,
    planner_check,
    preferred_times,
    schedule_generated_tasks,
    size_options,
    suggest_slots,
    weekly_capacity_minutes,
)

from .fixtures import profile_fixture, project_fixture, task_fixture

# Words that would turn a helpful note into a reprimand. The product principles
# rule these out explicitly ("avoid guilt- or punishment-based messaging").
GUILT_WORDS = ("failed", "fail", "behind", "broken", "lost your", "should have", "missed out", "penalty")

TUE_THU_SAT = profile_fixture()
MONDAY = date(2026, 8, 10)  # a Monday


def project_with(tasks, **extra):
    project = project_fixture(**extra)
    project["tasks"] = tasks
    return project


class AvailabilityTests(unittest.TestCase):
    def test_profile_days_are_honoured(self):
        self.assertEqual(available_weekdays(TUE_THU_SAT), {1, 3, 5})

    def test_short_day_names_parse(self):
        self.assertEqual(available_weekdays({"days": ["Mon", "wed", "SUN"]}), {0, 2, 6})

    def test_unparseable_days_fall_back_to_every_day(self):
        """A phrase onboarding did not anticipate must not leave the creator
        with a planner that can suggest nothing at all."""
        self.assertEqual(available_weekdays({"days": ["whenever I can"]}), set(range(7)))
        self.assertEqual(available_weekdays(None), set(range(7)))

    def test_weekly_capacity_parsing(self):
        self.assertEqual(weekly_capacity_minutes({"time": "3 hours / week"}), 180)
        self.assertEqual(weekly_capacity_minutes({"time": "5 hours / week"}), 300)
        self.assertEqual(weekly_capacity_minutes({"time": "30 minutes / day"}), 210)
        self.assertEqual(weekly_capacity_minutes({"time": "whenever"}), 180)

    def test_daily_capacity_divides_across_available_days(self):
        self.assertEqual(daily_capacity_minutes(TUE_THU_SAT), 60)  # 180 / 3 days

    def test_time_of_day_hint_is_respected(self):
        self.assertEqual(preferred_times({"time": "1 hour / morning"})[0], time(7, 30))
        self.assertEqual(preferred_times({"time": "evenings only"})[0], time(19, 0))


class SlotSuggestionTests(unittest.TestCase):
    def setUp(self):
        self.task = task_fixture("task_one", minutes=30)
        self.project = project_with([self.task], publishTarget="2026-09-01")

    def test_slots_only_land_on_available_days(self):
        slots = suggest_slots(
            profile=TUE_THU_SAT, projects=[self.project], project=self.project,
            task=self.task, from_date=MONDAY,
        )
        self.assertTrue(slots)
        for slot in slots:
            self.assertIn(date.fromisoformat(slot["date"]).weekday(), {1, 3, 5}, slot["label"])

    def test_slots_skip_a_time_that_is_already_taken(self):
        busy = task_fixture("task_busy", minutes=60, scheduledDate="2026-08-11", scheduledTime="19:00")
        project = project_with([self.task, busy], publishTarget="2026-09-01")
        slots = suggest_slots(
            profile=TUE_THU_SAT, projects=[project], project=project,
            task=self.task, from_date=MONDAY,
        )
        tuesday = next((slot for slot in slots if slot["date"] == "2026-08-11"), None)
        self.assertIsNotNone(tuesday)
        self.assertNotEqual(tuesday["time"], "19:00")

    def test_each_slot_carries_a_check_per_size(self):
        """Precomputing the sentence per (slot x size) is what lets the drawer
        switch between 'keep scope' and 'make it lighter' with no round trip."""
        slots = suggest_slots(
            profile=TUE_THU_SAT, projects=[self.project], project=self.project,
            task=self.task, from_date=MONDAY,
        )
        sizes = {str(option["minutes"]) for option in size_options(30)}
        self.assertEqual(set(slots[0]["checks"]), sizes)

    def test_slot_labels_are_human_readable(self):
        slots = suggest_slots(
            profile=TUE_THU_SAT, projects=[self.project], project=self.project,
            task=self.task, from_date=MONDAY,
        )
        self.assertRegex(slots[0]["label"], r"^(Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day, \d{1,2}:\d{2} (AM|PM)$")


class SizeTests(unittest.TestCase):
    def test_lighter_is_smaller_but_never_trivial(self):
        self.assertEqual(lighter_minutes(30), 20)
        self.assertEqual(lighter_minutes(15), 10)
        self.assertEqual(lighter_minutes(10), 10)

    def test_size_options_offer_keep_and_lighter(self):
        options = size_options(30)
        self.assertEqual(len(options), 2)
        self.assertFalse(options[0]["lighter"])
        self.assertTrue(options[1]["lighter"])
        self.assertEqual(options[1]["detail"], "Make it lighter")

    def test_a_minimum_block_offers_no_lighter_option(self):
        self.assertEqual(len(size_options(10)), 1)


class PlannerCheckTests(unittest.TestCase):
    def setUp(self):
        self.task = task_fixture("task_one", minutes=30)
        self.project = project_with([self.task], publishTarget="2026-08-20")

    def check(self, target, minutes=30, profile=TUE_THU_SAT):
        return planner_check(
            profile=profile, projects=[self.project], project=self.project,
            task=self.task, target_date=target, minutes=minutes,
        )

    def test_tone_is_only_ever_ok_or_caution(self):
        """There is no 'blocked'. The creator's call always wins."""
        for offset in range(0, 30):
            result = self.check(date(2026, 8, 10 + offset % 20))
            self.assertIn(result["tone"], {"ok", "caution"})

    def test_message_is_never_punitive(self):
        for offset in range(0, 20):
            message = self.check(date(2026, 8, 10) .replace(day=10 + offset % 20))["message"].lower()
            for word in GUILT_WORDS:
                self.assertNotIn(word, message, f"guilt language in: {message}")

    def test_landing_after_the_publish_target_is_flagged_gently(self):
        result = self.check(date(2026, 8, 25))
        self.assertEqual(result["tone"], "caution")
        self.assertIn("publish target", result["message"])
        self.assertIn("You can move the target", result["message"])

    def test_a_day_off_is_the_creators_call(self):
        result = self.check(date(2026, 8, 10))  # Monday, not in Tue/Thu/Sat
        self.assertEqual(result["tone"], "caution")
        self.assertIn("It's your call", result["message"])

    def test_an_overloaded_day_suggests_a_lighter_block(self):
        heavy = task_fixture("task_heavy", minutes=120, scheduledDate="2026-08-11", scheduledTime="09:00")
        self.project["tasks"].append(heavy)
        result = self.check(date(2026, 8, 11))
        self.assertEqual(result["tone"], "caution")
        self.assertIn("lighter", result["message"])

    def test_a_good_slot_reassures(self):
        result = self.check(date(2026, 8, 11))
        self.assertEqual(result["tone"], "ok")
        self.assertTrue(result["message"])


class MissedWorkTests(unittest.TestCase):
    def test_only_past_and_unfinished_blocks_count_as_missed(self):
        tasks = [
            task_fixture("late", scheduledDate="2026-08-08"),
            task_fixture("late_but_done", scheduledDate="2026-08-08", done=True),
            task_fixture("future", scheduledDate="2026-08-20"),
            task_fixture("today", scheduledDate="2026-08-11"),
            task_fixture("unscheduled"),
        ]
        missed = missed_blocks([project_with(tasks)], date(2026, 8, 11))
        self.assertEqual([item["taskId"] for item in missed], ["late"])

    def test_dormant_projects_are_never_treated_as_missed(self):
        """Pausing is a deliberate "not now". Treating parked work as overdue
        would be the guilt-by-default the product principles rule out."""
        tasks = [task_fixture("late", scheduledDate="2026-08-08")]
        for status in ("archived", "published", "paused"):
            with self.subTest(status=status):
                project = project_with(tasks, status=status)
                self.assertEqual(missed_blocks([project], date(2026, 8, 11)), [])


class RecoveryPlanTests(unittest.TestCase):
    def build(self, tasks, today=date(2026, 8, 11)):
        return build_recovery_plan(profile=TUE_THU_SAT, projects=[project_with(tasks)], today=today)

    def test_no_missed_work_means_no_plan(self):
        self.assertIsNone(self.build([task_fixture("future", scheduledDate="2026-08-20")]))

    def test_plan_is_smaller_and_lands_on_one_working_day(self):
        tasks = [
            task_fixture(f"late_{n}", minutes=30, scheduledDate="2026-08-06")
            for n in range(4)
        ]
        plan = self.build(tasks)
        self.assertLessEqual(len(plan["blocks"]), 3)
        self.assertEqual(len({block["scheduledDate"] for block in plan["blocks"]}), 1)
        self.assertLess(plan["totalMinutes"], plan["originalTotalMinutes"])
        self.assertEqual(date.fromisoformat(plan["day"]).weekday(), 1)  # next Tuesday

    def test_no_block_shrinks_below_the_floor(self):
        plan = self.build([task_fixture("late", minutes=10, scheduledDate="2026-08-06")])
        self.assertTrue(all(block["minutes"] >= 10 for block in plan["blocks"]))

    def test_missed_days_are_excused_so_the_rhythm_survives(self):
        """This is the whole product promise of Recovery Mode."""
        plan = self.build([task_fixture("late", scheduledDate="2026-08-08")])
        self.assertTrue(plan["streakPreserved"])
        self.assertIn("2026-08-08", plan["excusedDays"])
        self.assertIn("2026-08-10", plan["excusedDays"])
        self.assertNotIn("2026-08-11", plan["excusedDays"])  # today is not excused

    def test_plan_id_is_stable_for_the_same_situation(self):
        tasks = [task_fixture("late", scheduledDate="2026-08-06")]
        self.assertEqual(self.build(tasks)["id"], self.build(tasks)["id"])


class GeneratedPlanSchedulingTests(unittest.TestCase):
    def test_blocks_never_land_on_an_unavailable_day(self):
        """The old implementation honoured whatever weekday the model named, so
        a plan could be scheduled onto a day the creator marked unavailable."""
        tasks = [
            {"title": "Research", "minutes": 20, "day": "Monday", "type": "Research"},
            {"title": "Draft", "minutes": 20, "day": "Wednesday", "type": "Draft"},
        ]
        scheduled = schedule_generated_tasks(profile=TUE_THU_SAT, tasks=tasks, today=MONDAY)
        for task in scheduled:
            self.assertIn(date.fromisoformat(task["scheduledDate"]).weekday(), {1, 3, 5})

    def test_every_block_gets_a_time(self):
        """scheduledTime used to always be None, so nothing had a time of day."""
        tasks = [{"title": "Draft", "minutes": 20, "day": "Thursday", "type": "Draft"}]
        scheduled = schedule_generated_tasks(profile=TUE_THU_SAT, tasks=tasks, today=MONDAY)
        self.assertRegex(scheduled[0]["scheduledTime"], r"^\d{2}:\d{2}$")

    def test_the_models_day_is_honoured_when_the_creator_is_free(self):
        tasks = [{"title": "Draft", "minutes": 20, "day": "Thursday", "type": "Draft"}]
        scheduled = schedule_generated_tasks(profile=TUE_THU_SAT, tasks=tasks, today=MONDAY)
        self.assertEqual(scheduled[0]["scheduledDate"], "2026-08-13")  # that Thursday

    def test_blocks_do_not_pile_onto_one_day(self):
        tasks = [{"title": f"Block {n}", "minutes": 20, "day": "Tuesday", "type": "Draft"} for n in range(5)]
        scheduled = schedule_generated_tasks(profile=TUE_THU_SAT, tasks=tasks, today=MONDAY)
        per_day: dict[str, int] = {}
        for task in scheduled:
            per_day[task["scheduledDate"]] = per_day.get(task["scheduledDate"], 0) + 1
        self.assertTrue(all(count <= 2 for count in per_day.values()), per_day)

    def test_an_unrecognised_day_still_gets_scheduled(self):
        tasks = [{"title": "Draft", "minutes": 20, "day": "When ready", "type": "Draft"}]
        scheduled = schedule_generated_tasks(profile=TUE_THU_SAT, tasks=tasks, today=MONDAY)
        self.assertIsNotNone(scheduled[0]["scheduledDate"])


if __name__ == "__main__":
    unittest.main()
