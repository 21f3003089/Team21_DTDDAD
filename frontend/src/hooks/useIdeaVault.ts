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
  onPlan: (direction: Direction, sourceIdeaId: string | null) => Promise<void>,
) {
  const [pulse, setPulse] = useState<PlatformPulse | null>(null);
  const [directions, setDirections] = useState<Direction[] | null>(null);
  const [directionSource, setDirectionSource] = useState("");
  // Carried alongside the title so the project it becomes can point back at the
  // exact idea. Matching on the title alone failed for two of the three
  // directions, because the model rewrites the title in both of them.
  const [directionIdeaId, setDirectionIdeaId] = useState<string | null>(null);

  const save = useMutation(api.saveIdea);
  const updateIdea = useMutation(api.updateIdea);
  const loadPulse = useMutation(api.pulse);
  const saveOpportunity = useMutation(api.saveOpportunity);
  const generate = useMutation(api.directions);
  const plan = useMutation(onPlan);

  const notArchived = data.ideas.filter((idea) => idea.status !== "archived");
  // Three buckets, derived from the project each idea became rather than from a
  // status field, so pausing or publishing a project moves the idea for free.
  const outcomeOf = (idea: IdeaRecord) => data.ideaOutcomes[idea.id] ?? null;
  const isRealised = (idea: IdeaRecord) =>
    outcomeOf(idea)?.status === "published" || idea.status === "covered";
  const isInProduction = (idea: IdeaRecord) => {
    const outcome = outcomeOf(idea);
    return Boolean(outcome) && !isRealised(idea);
  };
  const activeIdeas = notArchived.filter((idea) => !isRealised(idea) && !isInProduction(idea));
  const inProduction = notArchived.filter(isInProduction);
  const realisedIdeas = notArchived.filter(isRealised);
  const coveredCount = realisedIdeas.length;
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
      setDirectionIdeaId(idea.id);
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
    try { await plan.mutate(direction, directionIdeaId); } catch { /* surfaced via error */ }
  }

  return {
    activeIdeas, inProduction, realisedIdeas, coveredCount, savedSignals, outcomeOf,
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
