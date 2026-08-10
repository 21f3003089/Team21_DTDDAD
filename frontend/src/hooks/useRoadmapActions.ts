import { api } from "../api/client";
import { useMutation } from "./useMutation";
import type { MutationEnvelope } from "../types";

/**
 * Completing and scheduling roadmap milestones.
 *
 * Scheduling is what puts a milestone on the Planner calendar beside the
 * production blocks; the roadmap still owns what to do and why.
 */
export function useRoadmapActions(applyMutation: (envelope: MutationEnvelope) => void) {
  const complete = useMutation(({ id, completed }: { id: string; completed: boolean }) =>
    api.updateRoadmapTask(id, completed));
  const schedule = useMutation(({ id, date }: { id: string; date: string | null }) =>
    api.scheduleRoadmapTask(id, date));

  async function toggleTask(id: string, completed: boolean) {
    try { applyMutation(await complete.mutate({ id, completed })); } catch { /* surfaced via error */ }
  }

  async function scheduleTask(id: string, date: string | null) {
    try { applyMutation(await schedule.mutate({ id, date })); } catch { /* surfaced via error */ }
  }

  return {
    toggleTask,
    scheduleTask,
    completing: complete.loading,
    scheduling: schedule.loading,
    error: complete.error || schedule.error,
    clearError: complete.clearError,
  };
}
