import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../api/client";
import { useMutation } from "./useMutation";
import type { MutationEnvelope, Project } from "../types";

const DRAFT_SAVE_DELAY_MS = 800;

/**
 * The draft → check → publish pipeline for one project.
 *
 * Holds the autosave timing, the unmount flush, and the three mutations, so the
 * panel that renders it contains no data logic. The flush matters: the app shell
 * unmounts a screen on every navigation, which is how the draft used to be lost.
 */
export function useProjectDraft(project: Project, applyMutation: (envelope: MutationEnvelope) => void) {
  const [draft, setDraft] = useState(project.draft ?? "");
  const [saved, setSaved] = useState(false);
  const review = useMutation(api.prepublish);
  const publish = useMutation(api.publishProject);
  const save = useMutation(api.saveDraft);
  const latestDraft = useRef(draft);
  latestDraft.current = draft;
  const persisted = project.draft ?? "";
  const published = project.status === "published";

  useEffect(() => {
    if (published || draft === persisted) return;
    const timer = window.setTimeout(async () => {
      try {
        applyMutation(await save.mutate(project.id, draft));
        setSaved(true);
        window.setTimeout(() => setSaved(false), 1600);
      } catch { /* surfaced through `error` */ }
    }, DRAFT_SAVE_DELAY_MS);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, project.id, published, persisted]);

  // Flush on unmount so navigating away mid-sentence still persists the text.
  useEffect(() => () => {
    const pending = latestDraft.current;
    if (!published && pending !== persisted) void api.saveDraft(project.id, pending).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const runCheck = useCallback(async () => {
    try {
      applyMutation(await review.mutate(draft, project.direction, project.id));
    } catch { /* surfaced through `error` */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, project.id]);

  const markPublished = useCallback(async (override: boolean) => {
    try {
      applyMutation(await publish.mutate(project.id, override));
      return true;
    } catch {
      return false;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.id]);

  return {
    draft,
    setDraft,
    saved,
    published,
    check: project.lastCheck ?? null,
    runCheck,
    markPublished,
    checking: review.loading,
    publishing: publish.loading,
    error: review.error || publish.error || save.error,
  };
}
