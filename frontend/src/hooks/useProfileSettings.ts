import { useState } from "react";
import { api } from "../api/client";
import { useMutation } from "./useMutation";
import type { MutationEnvelope, Profile } from "../types";

/**
 * Editing the creator profile after onboarding.
 *
 * Deliberately uses PATCH rather than PUT: PUT regenerates the roadmap, and
 * changing which days you are free must never cost progress already made.
 */
export function useProfileSettings(
  profile: Profile,
  applyMutation: (envelope: MutationEnvelope) => void,
  onProfileChange: (profile: Profile) => void,
) {
  const [form, setForm] = useState<Profile>(profile);
  const [saved, setSaved] = useState(false);
  const save = useMutation(api.updateProfile);
  const dirty = JSON.stringify(form) !== JSON.stringify(profile);

  function update<Key extends keyof Profile>(key: Key, value: Profile[Key]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function toggleDay(day: string) {
    update("days", form.days.includes(day) ? form.days.filter((item) => item !== day) : [...form.days, day]);
  }

  async function submit() {
    try {
      const result = await save.mutate(form);
      onProfileChange(result.profile);
      applyMutation(result);
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2200);
    } catch { /* surfaced via error */ }
  }

  return {
    form, update, toggleDay, submit, dirty, saved,
    saving: save.loading, error: save.error, clearError: save.clearError,
  };
}
