import { useCallback, useEffect, useState } from "react";
import { api } from "../api/client";
import type { Connection, CreatorState } from "../types";

const emptyState: CreatorState = {
  profile: null,
  roadmap: null,
  ideas: [],
  projects: [],
  practices: [],
  rewards: { coins: 120, streak: 6, badges: [], coinHistory: [] },
  focusProjectId: null,
};

export function useCreatorData(enabled = true) {
  const [data, setData] = useState(emptyState);
  const [loading, setLoading] = useState(true);
  const [connection, setConnection] = useState<Connection | null>(null);

  const refresh = useCallback(async () => {
    const [state, health] = await Promise.all([api.state(), api.health()]);
    setData({ ...emptyState, ...state });
    setConnection(health);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    setLoading(true);
    refresh().finally(() => setLoading(false));
  }, [enabled, refresh]);

  const merge = useCallback((patch: Partial<CreatorState>) => {
    setData((current) => ({ ...current, ...patch }));
  }, []);

  return { data, merge, refresh, loading, connection };
}
