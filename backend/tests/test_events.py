import unittest
from datetime import date, timedelta

from app.events import (
    COIN_RULES,
    BADGE_CREATOR_IN_MOTION,
    BADGE_FIRST_PUBLISH,
    BADGE_WEEK_IN_MOTION,
    EventType,
    derive_badges,
    derive_streak,
    record_event,
    total_actions,
    weekly_activity,
)
from app.store import SEED

from .fixtures import MemoryStore  # noqa: F401  (kept for symmetry with other suites)


def empty_state():
    return {"events": [], "rewards": {"coins": 0, "streak": 0, "badges": [], "coinHistory": [], "excusedDays": []}}


def state_with_days(days, event_type=EventType.TASK_COMPLETED):
    state = empty_state()
    for day in days:
        state["events"].append({"id": f"e_{day}", "type": event_type, "at": f"{day}T10:00:00+00:00", "payload": {}})
    return state


class CoinTests(unittest.TestCase):
    def test_every_advertised_rule_is_actually_granted(self):
        """The Progress screen renders COIN_RULES. If a rule here awards nothing,
        the UI advertises a reward the product never pays — which is exactly how
        'Finish private practice +15' and 'Use Recovery Mode +20' became fiction."""
        for rule in COIN_RULES:
            with self.subTest(rule=rule["event"]):
                state = empty_state()
                record_event(state, rule["event"])
                self.assertEqual(
                    state["rewards"]["coins"],
                    rule["amount"],
                    f"{rule['event']} advertises +{rule['amount']} but granted {state['rewards']['coins']}",
                )

    def test_reopening_a_task_returns_its_coins(self):
        state = empty_state()
        record_event(state, EventType.TASK_COMPLETED, label="Outline")
        self.assertEqual(state["rewards"]["coins"], 10)
        record_event(state, EventType.TASK_REOPENED, label="Outline")
        self.assertEqual(state["rewards"]["coins"], 0)

    def test_coins_never_go_negative(self):
        state = empty_state()
        record_event(state, EventType.TASK_REOPENED)
        self.assertEqual(state["rewards"]["coins"], 0)

    def test_coin_history_records_the_label(self):
        state = empty_state()
        record_event(state, EventType.IDEA_SAVED, label="Saved idea: Budgeting")
        entry = state["rewards"]["coinHistory"][0]
        self.assertEqual(entry["label"], "Saved idea: Budgeting")
        self.assertEqual(entry["amount"], 5)


class StreakTests(unittest.TestCase):
    def test_consecutive_days_count(self):
        today = date(2026, 8, 11)
        days = [(today - timedelta(days=n)).isoformat() for n in range(3)]
        self.assertEqual(derive_streak(state_with_days(days), today), 3)

    def test_a_gap_ends_the_streak(self):
        today = date(2026, 8, 11)
        days = [today.isoformat(), (today - timedelta(days=3)).isoformat()]
        self.assertEqual(derive_streak(state_with_days(days), today), 1)

    def test_yesterday_still_anchors_the_streak(self):
        """Passing midnight must not look like a broken streak before the
        creator has had any chance to work that day."""
        today = date(2026, 8, 11)
        days = [(today - timedelta(days=n)).isoformat() for n in (1, 2)]
        self.assertEqual(derive_streak(state_with_days(days), today), 2)

    def test_excused_days_bridge_a_gap(self):
        """Recovery Mode's whole promise: 'treat consistency as the ability to
        recover, not an unbroken streak'."""
        today = date(2026, 8, 11)
        state = state_with_days([today.isoformat(), (today - timedelta(days=3)).isoformat()])
        state["rewards"]["excusedDays"] = [
            (today - timedelta(days=1)).isoformat(),
            (today - timedelta(days=2)).isoformat(),
        ]
        self.assertEqual(derive_streak(state, today), 4)

    def test_publishing_five_times_cannot_inflate_the_streak(self):
        """The old code did `streak += 1` per publish, so five clicks were worth
        five days. A derived streak makes that arithmetically impossible."""
        state = empty_state()
        today = date.today()
        for _ in range(5):
            record_event(state, EventType.PROJECT_PUBLISHED)
        self.assertEqual(derive_streak(state, today), 1)

    def test_rescheduling_is_not_activity(self):
        """Moving a block is not doing the work, so it must not hold a streak up."""
        today = date(2026, 8, 11)
        state = state_with_days([today.isoformat()], event_type=EventType.TASK_RESCHEDULED)
        self.assertEqual(derive_streak(state, today), 0)


class BadgeTests(unittest.TestCase):
    def test_badges_are_derived_not_appended(self):
        state = empty_state()
        for _ in range(3):
            record_event(state, EventType.PROJECT_PUBLISHED)
        self.assertEqual(state["rewards"]["badges"].count(BADGE_FIRST_PUBLISH), 1)

    def test_week_completion_awards_week_in_motion(self):
        state = empty_state()
        record_event(state, EventType.ROADMAP_WEEK_COMPLETED, week=1)
        self.assertIn(BADGE_WEEK_IN_MOTION, state["rewards"]["badges"])

    def test_creator_in_motion_is_reachable(self):
        """The Progress screen has always shown 'Next: Creator in Motion' with a
        200-coin bar. Nothing awarded it."""
        state = empty_state()
        state["rewards"]["coins"] = 200
        self.assertIn(BADGE_CREATOR_IN_MOTION, derive_badges(state))


class ActivityTests(unittest.TestCase):
    def test_weekly_activity_has_seven_ordered_days(self):
        today = date(2026, 8, 11)
        state = state_with_days([today.isoformat(), (today - timedelta(days=2)).isoformat()])
        activity = weekly_activity(state, today)
        self.assertEqual(len(activity), 7)
        self.assertEqual(activity[-1]["date"], today.isoformat())
        self.assertEqual(activity[-1]["count"], 1)
        self.assertEqual(activity[-3]["count"], 1)
        self.assertEqual(activity[0]["count"], 0)

    def test_total_actions_counts_only_real_activity(self):
        state = empty_state()
        record_event(state, EventType.TASK_COMPLETED)
        record_event(state, EventType.TASK_RESCHEDULED)
        record_event(state, EventType.DRAFT_CHECKED)
        self.assertEqual(total_actions(state), 1)


class SeedTests(unittest.TestCase):
    def test_a_new_creator_starts_at_zero(self):
        """The old seed granted 120 coins, a six-day streak and a badge before
        any work was done, which made every number on Progress meaningless."""
        self.assertEqual(SEED["rewards"]["coins"], 0)
        self.assertEqual(SEED["rewards"]["streak"], 0)
        self.assertEqual(SEED["rewards"]["badges"], [])


if __name__ == "__main__":
    unittest.main()
