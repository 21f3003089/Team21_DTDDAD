import { useMemo, useState } from "react";
import { api } from "../api/client";
import { useMutation } from "./useMutation";
import type { MutationEnvelope, Profile, Roadmap, Theme } from "../types";

// Nothing about the creator is pre-answered. A prefilled niche is a stranger's
// answer sitting in your form, and it is the clearest tell that a screen was
// built from a mockup rather than for a person. Only the shape of the week
// carries a default, because "3 hours" is a starting point, not an identity.
const initialProfile: Profile = {
  theme: "", nicheDetail: "", niche: "",
  level: "", platform: "",
  goal: "", time: "3 hours / week",
  days: ["Tue", "Thu", "Sat"], confidence: "Nervous, but ready",
};

export const OTHER_THEME = "other";
export const NICHE_DETAIL_LIMIT = 60;

/** Three rungs, because "beginner" and "posted a few times" left no room for
 *  the creator who posts but cannot keep it up — the exact person this is for. */
export const LEVELS = [
  { value: "Just starting", detail: "Nothing published yet" },
  { value: "Posted a few times", detail: "Started, not consistent" },
  { value: "Posting on and off", detail: "Rhythm keeps breaking" },
];

export type GoalQuality = "empty" | "reach" | "too-long" | "measurable" | "needs-number";

/**
 * Judges a goal against the product's central rule: creators should aim at what
 * they control, not at an audience response.
 */
export function goalQuality(goal: string): GoalQuality {
  if (!goal.trim()) return "empty";
  if (/\b(views?|likes?|followers?|subscribers?|reach|impressions?)\b/i.test(goal)) return "reach";
  if (exceedsOneCycle(goal)) return "too-long";
  if (/\d/.test(goal)) return "measurable";
  return "needs-number";
}

/**
 * A goal aimed past the end of the cycle.
 *
 * The roadmap is hard-locked to four weeks, so "12 videos in 3 months" cannot be
 * finished inside the plan the app is about to build. Accepting it would have
 * the product promise something it structurally cannot deliver.
 */
export function exceedsOneCycle(goal: string): boolean {
  if (/\b(years?|quarters?|annually|yearly)\b/i.test(goal)) return true;
  const months = goal.match(/\b(\d+)\s*months?\b/i);
  if (months && Number(months[1]) > 1) return true;
  const weeks = goal.match(/\b(\d+)\s*weeks?\b/i);
  if (weeks && Number(weeks[1]) > 4) return true;
  const days = goal.match(/\b(\d+)\s*days?\b/i);
  return Boolean(days && Number(days[1]) > 31);
}

/**
 * Mirrors `themes.compose_niche` on the server: a theme is a category, the
 * optional detail is what makes it this creator's, and prompts want one string.
 */
export function composeNiche(themes: Theme[], themeId: string, detail: string): string {
  const label = themes.find((theme) => theme.id === themeId)?.label ?? "";
  const trimmed = detail.trim();
  if (themeId === OTHER_THEME) return trimmed || label;
  if (label && trimmed) return `${label} — ${trimmed}`;
  return trimmed || label;
}

export function useOnboarding(
  themes: Theme[],
  onComplete: (result: { profile: Profile; roadmap: Roadmap } & MutationEnvelope) => void,
) {
  const [form, setForm] = useState<Profile>(initialProfile);
  const [aiSuggestions, setAiSuggestions] = useState<string[]>([]);
  const save = useMutation(api.saveProfile);
  const suggest = useMutation(api.goalSuggestions);

  const selectedTheme = themes.find((theme) => theme.id === form.theme) ?? null;
  const niche = composeNiche(themes, form.theme ?? "", form.nicheDetail ?? "");
  // "Something else" carries no meaning on its own, so it alone requires detail.
  const themeAnswered = Boolean(form.theme) && (form.theme !== OTHER_THEME || (form.nicheDetail ?? "").trim().length >= 2);
  const contextReady = themeAnswered && Boolean(form.level) && Boolean(form.platform);
  const goalUsable = form.goal.trim().length >= 4 && !exceedsOneCycle(form.goal);
  const canSubmit = contextReady && goalUsable && form.days.length > 0;

  /**
   * Goals appear the instant a theme and platform are chosen, with no request.
   *
   * The hardest question in onboarding is the one this product exists to answer
   * — a creator who could already state a measurable four-week goal would not
   * need the app. These come from the server's static catalogue, so picking a
   * category is enough; the model is only asked if the creator wants something
   * bespoke.
   */
  const starterGoals = useMemo(
    () => (selectedTheme && form.platform ? selectedTheme.goals[form.platform] ?? [] : []),
    [selectedTheme, form.platform],
  );
  const suggestions = aiSuggestions.length ? aiSuggestions : starterGoals;

  function update<Key extends keyof Profile>(key: Key, value: Profile[Key]) {
    // Changing what the goal is *about* invalidates the goal itself, so it is
    // cleared rather than left describing the previous theme or platform.
    const changesGoalContext = key === "theme" || key === "level" || key === "platform" || key === "time";
    setForm((current) => ({
      ...current,
      [key]: value,
      ...(changesGoalContext && current[key] !== value ? { goal: "" } : {}),
    }));
    if (changesGoalContext) {
      setAiSuggestions([]);
      suggest.clearError();
    }
  }

  function setDetail(value: string) {
    setForm((current) => ({ ...current, nicheDetail: value.slice(0, NICHE_DETAIL_LIMIT) }));
  }

  function toggleDay(day: string) {
    update("days", form.days.includes(day) ? form.days.filter((item) => item !== day) : [...form.days, day]);
  }

  /** The escape hatch: ask the model for goals the catalogue would not produce. */
  async function generateSuggestions() {
    if (!contextReady) return;
    try {
      const result = await suggest.mutate({
        niche, level: form.level, platform: form.platform, time: form.time,
      });
      setAiSuggestions(result.suggestions);
    } catch { /* surfaced via suggestError */ }
  }

  async function submit() {
    try { onComplete(await save.mutate({ ...form, niche })); } catch { /* surfaced via error */ }
  }

  return {
    form, niche, selectedTheme, update, setDetail, toggleDay, submit,
    quality: goalQuality(form.goal),
    contextReady, canSubmit,
    suggestions, usingAiSuggestions: aiSuggestions.length > 0, generateSuggestions,
    saving: save.loading, error: save.error, clearError: save.clearError,
    suggesting: suggest.loading, suggestError: suggest.error, clearSuggestError: suggest.clearError,
  };
}
