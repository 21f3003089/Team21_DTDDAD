import { Navigate, Outlet, useLocation } from "react-router-dom";
import type { ReactNode } from "react";
import type { CreatorState } from "./types";

/**
 * Every addressable surface in the app, in one place.
 *
 * Routing is real (not a `useState<View>`) for three reasons: contextual
 * surfaces like Recovery Mode and the Pre-Publish check need their own address
 * so anything can link to them, the browser back button has to work, and an
 * unknown path must land somewhere real instead of rendering a blank screen.
 */
export const paths = {
  login: "/login",
  welcome: "/welcome",
  onboarding: "/onboarding",
  home: "/home",
  roadmap: "/roadmap",
  ideas: "/ideas",
  planner: "/planner",
  progress: "/progress",
  settings: "/settings",
  review: "/review",
} as const;

/** Destinations that appear in the sidebar and mobile tab bar. */
export const navPaths = [paths.home, paths.roadmap, paths.ideas, paths.planner, paths.progress] as const;

/** Routes a signed-out visitor may see. Everything else bounces to /login. */
const publicPaths: string[] = [paths.login];

/** Routes reachable before onboarding has produced a profile and roadmap. */
const preOnboardingPaths: string[] = [paths.login, paths.welcome, paths.onboarding];

export function isNavPath(pathname: string) {
  return navPaths.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

/**
 * Sends a signed-out visitor to the login screen, remembering where they were
 * headed so `Login` can return them there instead of dumping them on Home.
 */
export function RequireAuth({ authenticated, children }: { authenticated: boolean; children: ReactNode }) {
  const location = useLocation();
  if (!authenticated && !publicPaths.includes(location.pathname)) {
    return <Navigate to={paths.login} replace state={{ from: location.pathname + location.search }} />;
  }
  return <>{children}</>;
}

/**
 * Onboarding gate. A creator with no profile or roadmap has nothing for the
 * main app to render, so they are held on the pre-onboarding routes — but
 * `/welcome` stays reachable so the first-run introduction is not skipped.
 */
export function RequireProfile({ data }: { data: CreatorState }) {
  const location = useLocation();
  const onboarded = Boolean(data.profile && data.roadmap);
  if (!onboarded && !preOnboardingPaths.includes(location.pathname)) {
    return <Navigate to={paths.onboarding} replace />;
  }
  return <Outlet />;
}

/** Where "/" and any unknown path should land, given how far the creator has got. */
export function landingPath(data: CreatorState) {
  return data.profile && data.roadmap ? paths.home : paths.welcome;
}
