import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../api/client";
import type { Connection, CreatorState, MutationEnvelope } from "../types";

const emptyState: CreatorState = {
  profile: null,
  roadmap: null,
  ideas: [],
  projects: [],
  practices: [],
  rewards: { coins: 0, streak: 0, badges: [], coinHistory: [], excusedDays: [] },
  focusProjectId: null,
  events: [],
  coinRules: [],
  activity: [],
  totalActions: 0,
  nextBadge: null,
  schedule: [],
  nextAction: null,
  themes: [],
  cycle: null,
  pastCycles: [],
  cycleReview: null,
  carriedForward: { coins: 0, streak: 0, badges: 0, ideas: 0, published: 0 },
  ideaOutcomes: {},
};

/** Don't refetch more than once every 30s when a tab is focused repeatedly. */
const REFRESH_INTERVAL_MS = 30_000;

export function useCreatorData(enabled = true) {
  const [data, setData] = useState(emptyState);
  const [loading, setLoading] = useState(true);
  const [connection, setConnection] = useState<Connection | null>(null);
  const lastFetchedAt = useRef(0);

  const refresh = useCallback(async () => {
    const [state, health] = await Promise.all([api.state(), api.health()]);
    lastFetchedAt.current = Date.now();
    setData({ ...emptyState, ...state });
    setConnection(health);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    setLoading(true);
    refresh().finally(() => setLoading(false));
  }, [enabled, refresh]);

  // Optimistic merges make the client authoritative between fetches, so the two
  // copies drift apart over a long session. Resyncing whenever the creator comes
  // back to the tab keeps that window short without polling.
  useEffect(() => {
    if (!enabled) return;
    const resync = () => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - lastFetchedAt.current < REFRESH_INTERVAL_MS) return;
      void refresh().catch(() => { /* a failed resync keeps the last good state */ });
    };
    window.addEventListener("focus", resync);
    document.addEventListener("visibilitychange", resync);
    return () => {
      window.removeEventListener("focus", resync);
      document.removeEventListener("visibilitychange", resync);
    };
  }, [enabled, refresh]);

  const merge = useCallback((patch: Partial<CreatorState>) => {
    setData((current) => ({ ...current, ...patch }));
  }, []);

  /**
   * Fold a server mutation response into state.
   *
   * Every mutation returns the same envelope, so this is the only place that
   * knows how a result becomes new state. Rewards in particular are taken
   * verbatim from the server — the client used to recompute `coins + 40` and
   * `streak + 1` itself in three screens, which silently disagreed with the
   * backend the moment either side changed.
   */
  const applyMutation = useCallback((envelope: MutationEnvelope) => {
    setData((current) => {
      const next: CreatorState = { ...current };
      if (envelope.rewards) next.rewards = envelope.rewards;
      if (envelope.schedule) next.schedule = envelope.schedule;
      if (envelope.nextAction !== undefined) next.nextAction = envelope.nextAction;
      if (envelope.activity) next.activity = envelope.activity;
      if (envelope.totalActions !== undefined) next.totalActions = envelope.totalActions;
      if (envelope.nextBadge !== undefined) next.nextBadge = envelope.nextBadge;
      if (envelope.roadmap) next.roadmap = envelope.roadmap;
      if (envelope.projects) next.projects = envelope.projects;
      if (envelope.project) {
        const updated = envelope.project;
        next.projects = current.projects.some((project) => project.id === updated.id)
          ? current.projects.map((project) => (project.id === updated.id ? updated : project))
          : [updated, ...current.projects];
      }
      if (envelope.focusProjectId !== undefined) next.focusProjectId = envelope.focusProjectId;
      // Finishing the last milestone ends the cycle, so the review has to appear
      // in the same beat as the tick that earned it — not on the next reload.
      if (envelope.cycle !== undefined) next.cycle = envelope.cycle;
      if (envelope.cycleReview !== undefined) next.cycleReview = envelope.cycleReview;
      if (envelope.carriedForward) next.carriedForward = envelope.carriedForward;
      if (envelope.ideaOutcomes) next.ideaOutcomes = envelope.ideaOutcomes;
      if (envelope.pastCycles) next.pastCycles = envelope.pastCycles;
      if (envelope.profile) next.profile = envelope.profile;
      return next;
    });
  }, []);

  return { data, merge, applyMutation, refresh, loading, connection };
}
