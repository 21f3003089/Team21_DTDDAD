import { useEffect, useState } from "react";
import { api } from "../api/client";
import { useMutation } from "./useMutation";
import type { RescheduleOptions } from "../types";

/**
 * Loads the server-computed slots and size choices for one block.
 *
 * Lives here rather than inside the drawer so the component stays presentational
 * and the fetch/cancel behaviour is testable on its own.
 */
export function useRescheduleOptions(projectId: string, taskId: string, fallbackMinutes: number) {
  const [options, setOptions] = useState<RescheduleOptions | null>(null);
  const load = useMutation(api.rescheduleOptions);

  useEffect(() => {
    let cancelled = false;
    setOptions(null);
    load
      .mutate(projectId, taskId)
      .then((result) => { if (!cancelled) setOptions(result); })
      .catch(() => { /* the drawer still works with the manual date/time inputs */ });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, taskId]);

  const slots = options?.slots ?? [];
  // Always offer at least "keep current scope" so the tiles never render empty
  // while the request is still in flight.
  const sizes = options?.sizes ?? [
    { minutes: fallbackMinutes, label: `${fallbackMinutes} minutes`, detail: "Keep current scope", lighter: false },
  ];

  return { options, slots, sizes, loading: load.loading, error: load.error };
}
