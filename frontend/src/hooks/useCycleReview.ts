import { useMemo, useState } from "react";
import { api } from "../api/client";
import { exceedsOneCycle, goalQuality } from "./useOnboarding";
import { useMutation } from "./useMutation";
import type { CycleReview, MutationEnvelope, Profile } from "../types";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/**
 * Closing one four-week cycle and opening the next.
 *
 * The recalibration is the point. Someone arriving here has four weeks of
 * evidence about what they can actually sustain, and the next goal should be
 * built from that rather than from the same optimism as last time — so the
 * suggested goal is scaled from what they shipped, and the working days come
 * pre-loaded for editing.
 *
 * Goal and days travel with `POST /cycle/start` rather than being saved first.
 * Saving through the profile endpoint would generate a roadmap that starting
 * the cycle immediately discards, and that call is the slowest in the app.
 */
export function useCycleReview(
  review: CycleReview | null,
  profile: Profile | null,
  applyMutation: (envelope: MutationEnvelope) => void,
) {
  const [goal, setGoal] = useState(review?.suggestedGoal ?? "");
  const [days, setDays] = useState<string[]>(profile?.days ?? []);
  const start = useMutation(api.startNewCycle);

  const quality = goalQuality(goal);
  const canStart = goal.trim().length >= 4 && !exceedsOneCycle(goal) && days.length > 0;

  /**
   * Did the four weeks go the way the plan assumed?
   *
   * Deliberately compares intent against effort — days promised against days
   * worked — and never against an audience response. A creator who worked
   * fewer days than they planned does not need to be told they failed; they
   * need next month's plan to assume the number that turned out to be true.
   */
  const pacing = useMemo(() => {
    if (!review || !review.days.planned) return null;
    const ratio = review.days.worked / review.days.planned;
    if (ratio >= 0.9) return {
      tone: "steady" as const,
      message: "You showed up about as often as you planned to. Keep the same week.",
    };
    if (ratio >= 0.5) return {
      tone: "close" as const,
      message: "You worked fewer days than you set aside. Consider planning for the days you actually used.",
    };
    return {
      tone: "lighter" as const,
      message: "The week you planned was heavier than the one you had. A smaller plan you finish beats a bigger one you don't.",
    };
  }, [review]);

  function toggleDay(day: string) {
    setDays((current) =>
      current.includes(day) ? current.filter((item) => item !== day) : [...current, day],
    );
  }

  async function startNextCycle() {
    try {
      applyMutation(await start.mutate({ goal: goal.trim(), days }));
      return true;
    } catch {
      return false;
    }
  }

  return {
    goal, setGoal, days, toggleDay, allDays: DAYS,
    quality, canStart, pacing, startNextCycle,
    starting: start.loading, error: start.error, clearError: start.clearError,
  };
}
