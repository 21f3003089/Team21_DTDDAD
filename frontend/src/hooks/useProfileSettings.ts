import { useMemo, useState } from "react";
import { api } from "../api/client";
import { composeNiche, exceedsOneCycle, OTHER_THEME } from "./useOnboarding";
import { useMutation } from "./useMutation";
import type { CycleStatus, MutationEnvelope, Profile, Project, Theme } from "../types";

/** Which fields, when changed, invalidate what. */
const DIRECTION_FIELDS = ["theme", "nicheDetail", "platform"] as const;
const ROADMAP_FIELDS = ["theme", "nicheDetail", "platform", "goal", "level"] as const;

export interface ChangeImpact {
  /** Nothing downstream breaks — scheduling simply uses the new answers next time. */
  forwardOnly: boolean;
  /** The roadmap now describes work that no longer matches the creator. */
  roadmapStale: boolean;
  /** The active project was built for the old theme or platform. */
  conflictingProject: Project | null;
}

/**
 * Editing the creator profile after onboarding.
 *
 * Uses PATCH rather than PUT deliberately: PUT regenerates the roadmap, and
 * changing which days you are free must never cost progress already made.
 *
 * The point of this hook is the impact calculation. Two tiers of change hide
 * behind one form, and the app used to treat them identically — switching from
 * Instagram to YouTube silently left an active project full of "design the
 * slides" blocks. A direction change now regenerates the plan in the same
 * action, and is rate-limited, because that call is the slowest in the app and
 * because rebuilding a four-week plan every day defeats its purpose.
 */
export function useProfileSettings(
  profile: Profile,
  themes: Theme[],
  projects: Project[],
  cycle: CycleStatus | null,
  applyMutation: (envelope: MutationEnvelope) => void,
  onProfileChange: (profile: Profile) => void,
) {
  const [form, setForm] = useState<Profile>(profile);
  const [saved, setSaved] = useState(false);
  const save = useMutation(api.updateProfile);
  const rebuild = useMutation(api.rebuildRoadmap);
  const newCycle = useMutation(api.startNewCycle);

  const composed = composeNiche(themes, form.theme ?? "", form.nicheDetail ?? "");
  // A profile saved before the theme catalogue existed has a niche but no
  // theme id. It must stay editable, and saving must not blank the niche it
  // already has — composeNiche returns "" when there is no theme to compose.
  const niche = composed || (form.niche ?? "").trim();
  // Settled, not locked. Disabling the fields is kinder than accepting an edit
  // and refusing it on save — and the escape is always one click away.
  const directionSettled = Boolean(cycle?.directionSettled);
  const changed = <K extends keyof Profile>(key: K) => form[key] !== profile[key];
  const dirty = JSON.stringify({ ...form, niche }) !== JSON.stringify(profile);

  const impact = useMemo<ChangeImpact>(() => {
    const directionChanged = DIRECTION_FIELDS.some((key) => form[key] !== profile[key]);
    const roadmapStale = ROADMAP_FIELDS.some((key) => form[key] !== profile[key]);
    // Only an active project conflicts. Published work is history and paused
    // work is already set aside by choice.
    const active = projects.find((project) => project.status === "active") ?? null;
    return {
      forwardOnly: !roadmapStale,
      roadmapStale,
      conflictingProject: directionChanged ? active : null,
    };
  }, [form, profile, projects]);

  const themeAnswered = form.theme
    ? form.theme !== OTHER_THEME || (form.nicheDetail ?? "").trim().length >= 2
    : niche.length >= 2;
  const canSave = dirty && themeAnswered && form.days.length > 0
    && form.goal.trim().length >= 4 && !exceedsOneCycle(form.goal);

  function update<Key extends keyof Profile>(key: Key, value: Profile[Key]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function setDetail(value: string) {
    setForm((current) => ({ ...current, nicheDetail: value.slice(0, 60) }));
  }

  function toggleDay(day: string) {
    update("days", form.days.includes(day) ? form.days.filter((item) => item !== day) : [...form.days, day]);
  }

  /**
   * Save, and bring the roadmap along with it.
   *
   * Rebuilding used to be a second button the creator had to understand and
   * press. That was the app asking someone to do its own housekeeping: a
   * roadmap describing Instagram after you have moved to YouTube is not a
   * choice you are making, it is the app being inconsistent with itself.
   *
   * So a direction change saves and regenerates in one action. What stays a
   * genuine question is the in-flight project, because only the creator can
   * decide whether to finish it or set it aside.
   */
  async function submit() {
    try {
      const result = await save.mutate({ ...form, niche });
      onProfileChange(result.profile);
      applyMutation(result);
      if (impact.roadmapStale) applyMutation(await rebuild.mutate());
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2400);
      return true;
    } catch {
      return false;
    }
  }

  /** Close the current four weeks and open a fresh set with the edits applied. */
  async function startNewCycle() {
    try {
      if (dirty) {
        const result = await save.mutate({ ...form, niche });
        onProfileChange(result.profile);
        applyMutation(result);
      }
      applyMutation(await newCycle.mutate());
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2400);
      return true;
    } catch {
      return false;
    }
  }

  return {
    form, niche, update, setDetail, toggleDay, submit,
    changed, dirty, canSave, saved, impact, directionSettled, cycle, startNewCycle,
    selectedTheme: themes.find((theme) => theme.id === form.theme) ?? null,
    saving: save.loading || rebuild.loading,
    startingCycle: newCycle.loading,
    error: save.error || rebuild.error || newCycle.error,
    clearError: save.clearError,
  };
}
