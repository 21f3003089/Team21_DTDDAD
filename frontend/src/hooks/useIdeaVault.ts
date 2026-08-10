import { useState } from "react";
import { api } from "../api/client";
import { useMutation } from "./useMutation";
import type {
  CreatorState, Direction, IdeaRecord, MutationEnvelope, PlatformPulse, PulseSignal,
} from "../types";

/**
 * The Idea Vault: capture, analyse, mark covered, Platform Pulse, and the
 * handoff into a production plan.
 *
 * `savedSignals` is derived from the vault rather than tracked locally — a
 * local Set forgot what had been saved the moment you left the screen, which is
 * how the same opportunity ended up saved twice.
 */
export function useIdeaVault(
  data: CreatorState,
  merge: (patch: Partial<CreatorState>) => void,
  applyMutation: (envelope: MutationEnvelope) => void,
  onPlan: (direction: Direction) => Promise<void>,
) {
  const [pulse, setPulse] = useState<PlatformPulse | null>(null);
  const [directions, setDirections] = useState<Direction[] | null>(null);
  const [directionSource, setDirectionSource] = useState("");

  const save = useMutation(api.saveIdea);
  const updateIdea = useMutation(api.updateIdea);
  const loadPulse = useMutation(api.pulse);
  const saveOpportunity = useMutation(api.saveOpportunity);
  const generate = useMutation(api.directions);
  const plan = useMutation(onPlan);

  const activeIdeas = data.ideas.filter((idea) => idea.status !== "archived");
  const coveredCount = data.ideas.filter((idea) => idea.status === "covered").length;
  const savedSignals = new Set(
    data.ideas.filter((idea) => idea.source === "platform_pulse").map((idea) => idea.analysis.title),
  );

  async function addIdea(text: string, image: string | null) {
    try {
      const result = await save.mutate({ text, media: image ? { data: image } : null });
      merge({ ideas: [result.record, ...data.ideas] });
      applyMutation(result);
      return true;
    } catch {
      return false;
    }
  }

  async function getDirections(idea: IdeaRecord, signal?: PulseSignal) {
    try {
      const result = await generate.mutate({ idea, signal });
      setDirections(result.directions);
      setDirectionSource(idea.analysis.title);
    } catch { /* surfaced via error */ }
  }

  async function toggleCovered(idea: IdeaRecord) {
    try {
      const updated = await updateIdea.mutate(idea.id, idea.status === "covered" ? "active" : "covered");
      merge({ ideas: data.ideas.map((item) => (item.id === idea.id ? updated : item)) });
    } catch { /* surfaced via error */ }
  }

  async function generatePulse() {
    try { setPulse(await loadPulse.mutate()); } catch { /* surfaced via error */ }
  }

  async function saveSignal(signal: PulseSignal, startDirections = false) {
    try {
      const result = await saveOpportunity.mutate(signal);
      // The server dedupes, so re-saving returns the existing record rather
      // than creating a second vault entry.
      if (!result.duplicate) merge({ ideas: [result.record, ...data.ideas] });
      applyMutation(result);
      if (startDirections) await getDirections(result.record, signal);
    } catch { /* surfaced via error */ }
  }

  async function createPlan(direction: Direction) {
    try { await plan.mutate(direction); } catch { /* surfaced via error */ }
  }

  return {
    activeIdeas, coveredCount, savedSignals,
    pulse, directions, directionSource, dismissDirections: () => setDirections(null),
    addIdea, getDirections, toggleCovered, generatePulse, saveSignal, createPlan,
    saving: save.loading,
    updatingIdea: updateIdea.loading,
    loadingPulse: loadPulse.loading,
    savingOpportunity: saveOpportunity.loading,
    generating: generate.loading,
    planning: plan.loading,
    error: save.error || updateIdea.error || loadPulse.error || saveOpportunity.error || generate.error || plan.error,
  };
}
