import { useEffect, useState } from "react";
import { api } from "../api/client";
import type { AuthUser } from "../types";

export function useAuth() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.me().then(setUser).catch(() => setUser(null)).finally(() => setLoading(false));
  }, []);

  async function login(username: string, password: string) {
    const authenticated = await api.login(username, password);
    setUser(authenticated);
  }

  async function logout() {
    await api.logout();
    // Planner view preferences are scoped to the signed-in creator, so they go
    // with the session rather than lingering for whoever logs in next.
    localStorage.removeItem("planner-selected-date");
    localStorage.removeItem("planner-calendar-view");
    setUser(null);
  }

  return { user, loading, login, logout };
}
