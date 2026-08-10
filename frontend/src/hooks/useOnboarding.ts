import { useState } from "react";
import { api } from "../api/client";
import { useMutation } from "./useMutation";
import type { MutationEnvelope, Profile, Roadmap } from "../types";

const initialProfile: Profile = {
  niche: "Personal finance", level: "Beginner", platform: "Instagram",
  goal: "", time: "3 hours / week",
  days: ["Tue", "Thu", "Sat"], confidence: "Nervous, but ready",
};

export type GoalQuality = "empty" | "reach" | "measurable" | "needs-number";

/**
 * Judges a goal against the product's central rule: creators should aim at what
 * they control, not at an audience response.
 */
export function goalQuality(goal: string): GoalQuality {
  if (!goal.trim()) return "empty";
  if (/\b(views?|likes?|followers?|subscribers?|reach|impressions?)\b/i.test(goal)) return "reach";
  if (/\d/.test(goal)) return "measurable";
  return "needs-number";
}

export function useOnboarding(
  onComplete: (result: { profile: Profile; roadmap: Roadmap } & MutationEnvelope) => void,
) {
  const [form, setForm] = useState<Profile>(initialProfile);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const save = useMutation(api.saveProfile);
  const suggest = useMutation(api.goalSuggestions);

  function update<Key extends keyof Profile>(key: Key, value: Profile[Key]) {
    // Changing what the goal is *about* invalidates the goal itself, so it is
    // cleared rather than left describing the previous niche or platform.
    const changesGoalContext = key === "niche" || key === "level" || key === "platform" || key === "time";
    setForm((current) => ({
      ...current,
      [key]: value,
      ...(changesGoalContext && current[key] !== value ? { goal: "" } : {}),
    }));
    if (changesGoalContext) {
      setSuggestions([]);
      suggest.clearError();
    }
  }

  function toggleDay(day: string) {
    update("days", form.days.includes(day) ? form.days.filter((item) => item !== day) : [...form.days, day]);
  }

  async function generateSuggestions() {
    if (form.niche.trim().length < 2) return;
    try {
      const result = await suggest.mutate({
        niche: form.niche, level: form.level, platform: form.platform, time: form.time,
      });
      setSuggestions(result.suggestions);
    } catch { /* surfaced via suggestError */ }
  }

  async function submit() {
    try { onComplete(await save.mutate(form)); } catch { /* surfaced via error */ }
  }

  return {
    form, update, toggleDay, submit,
    quality: goalQuality(form.goal),
    suggestions, generateSuggestions,
    saving: save.loading, error: save.error, clearError: save.clearError,
    suggesting: suggest.loading, suggestError: suggest.error, clearSuggestError: suggest.clearError,
  };
}
