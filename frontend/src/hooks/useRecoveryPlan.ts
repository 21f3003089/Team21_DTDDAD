import { useCallback, useEffect, useState } from "react";
import { api } from "../api/client";
import { useMutation } from "./useMutation";
import type { MutationEnvelope, Project, RecoveryStatus } from "../types";

/**
 * Recovery Mode's data: what slipped, the lighter plan, and accepting it.
 *
 * Accepting deliberately returns the envelope rather than folding it itself —
 * state merging belongs to the caller that owns the creator state, not to a
 * feature hook.
 */
export function useRecoveryPlan(onApplied: (envelope: MutationEnvelope & { projects: Project[] }) => void) {
  const [status, setStatus] = useState<RecoveryStatus | null>(null);
  const load = useMutation(api.recovery);
  const accept = useMutation(api.acceptRecovery);

  useEffect(() => {
    let cancelled = false;
    load.mutate().then((result) => { if (!cancelled) setStatus(result); }).catch(() => { /* surfaced via error */ });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const acceptPlan = useCallback(async () => {
    if (!status?.plan) return false;
    try {
      onApplied(await accept.mutate(status.plan.id));
      return true;
    } catch {
      return false;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status?.plan?.id]);

  return {
    status,
    plan: status?.plan ?? null,
    missedCount: status?.missed.length ?? 0,
    streak: status?.streak ?? 0,
    alreadyAccepted: status?.alreadyAccepted ?? false,
    acceptPlan,
    loading: load.loading,
    accepting: accept.loading,
    error: load.error || accept.error,
    clearError: accept.clearError,
  };
}
