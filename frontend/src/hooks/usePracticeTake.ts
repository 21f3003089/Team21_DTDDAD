import { useState } from "react";
import { api } from "../api/client";
import { useMutation } from "./useMutation";
import { useRecorder } from "./useRecorder";
import type { MutationEnvelope, PracticeRecord } from "../types";

/**
 * Recording a practice take and getting it analysed.
 *
 * Wraps the recorder so a blocked microphone surfaces as a message instead of
 * failing silently — the old card's button simply appeared broken in that case.
 */
export function usePracticeTake(
  projectId: string,
  practices: PracticeRecord[],
  applyMutation: (envelope: MutationEnvelope) => void,
) {
  const [recorderError, setRecorderError] = useState("");
  const practice = useMutation(api.practice);
  const recorder = useRecorder(async (data) => {
    try {
      applyMutation(await practice.mutate(data, projectId));
    } catch { /* surfaced through `error` */ }
  });

  async function toggle() {
    setRecorderError("");
    try {
      await recorder.toggle();
    } catch (error) {
      setRecorderError(error instanceof Error ? error.message : "Microphone unavailable in this browser.");
    }
  }

  return {
    toggle,
    recording: recorder.recording,
    analysing: practice.loading,
    feedback: practices[0]?.feedback ?? null,
    error: practice.error || recorderError,
  };
}
