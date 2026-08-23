import { Navigate, Outlet, useLocation } from "react-router-dom";
import type { CompassState } from "./types";

/**
 * Every addressable surface, in one place.
 *
 * Note what is *not* here: there is no `/planner` and no `/roadmap` as separate
 * destinations any more. The roadmap and the production plan turned out to be
 * the same object, so `/plan` shows the four weeks and `/studio` is where the
 * current piece gets made. Two tabs that nobody could tell apart became one arc
 * and one workbench.
 */
export const paths = {
  welcome: "/welcome",
  onboarding: "/onboarding",
  home: "/home",
  plan: "/plan",
  ideas: "/ideas",
  studio: "/studio",
  practice: "/practice",
  progress: "/progress",
  reflect: "/reflect",
  review: "/review",
  settings: "/settings",
} as const;

export const navPaths = [paths.home, paths.plan, paths.ideas, paths.studio, paths.practice, paths.progress, paths.reflect] as const;

const preOnboarding: string[] = [paths.welcome, paths.onboarding];

export function isNavPath(pathname: string) {
  return navPaths.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

/**
 * Holds a creator with no profile on the pre-onboarding routes.
 *
 * `/welcome` stays reachable so the introduction is never skipped, and any
 * other path redirects rather than rendering a screen with nothing in it.
 */
export function RequireProfile({ state }: { state: CompassState }) {
  const location = useLocation();
  const ready = Boolean(state.profile && state.cycle);
  if (!ready && !preOnboarding.includes(location.pathname)) {
    return <Navigate to={paths.onboarding} replace />;
  }
  return <Outlet />;
}

export function landingPath(state: CompassState) {
  return state.profile && state.cycle ? paths.home : paths.welcome;
}
