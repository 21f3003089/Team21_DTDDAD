import {
  BarChart3, BookOpen, CalendarRange, Flame, Home, Mic, PenSquare,
  Settings2, Trophy,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { paths } from "../routes";
import { useCompass } from "../store/store";
import { snapshot } from "../store/selectors";
import { useMemo } from "react";

/**
 * The frame around every screen.
 *
 * The sidebar carries live counts rather than being a static list of links.
 * That is the difference between navigation and orientation: "Ideas 3" tells
 * you there is something to work with, and a dot on Studio tells you a draft is
 * waiting — neither requires opening the tab to find out.
 */
const NAV: Array<[string, string, LucideIcon]> = [
  [paths.home, "Today", Home],
  [paths.plan, "The plan", CalendarRange],
  [paths.ideas, "Create", PenSquare],
  [paths.practice, "Practice", Mic],
  [paths.progress, "Insights", BarChart3],
  [paths.reflect, "Reflect", BookOpen],
];

const linkClass = ({ isActive }: { isActive: boolean }) => (isActive ? "active" : "");

export function AppShell({ pathname }: { pathname: string }) {
  const navigate = useNavigate();
  const { state } = useCompass();
  const view = useMemo(() => snapshot(state), [state]);

  const badgeFor: Record<string, string | null> = {
    [paths.ideas]: state.ideas.filter((idea) => idea.status === "captured").length.toString(),
    [paths.studio]: view.piece && !view.piece.publishedAt ? "•" : null,
    [paths.practice]: state.practice.length ? String(state.practice.length) : null,
    [paths.plan]: view.status?.needsReview ? "✓" : null,
  };

  return (
    <div className="app-shell" data-creator-theme={state.profile?.theme ?? "other"}>
      <aside className="sidebar">
        <button className="brand" onClick={() => navigate(paths.home)}>
          <span className="brand__mark"><img src="/creator-compass-logo.svg" alt="" /></span>
          <span><strong>Creator Compass</strong><small>Create with clarity</small></span>
        </button>

        <nav>
          {NAV.map(([path, label, Icon]) => {
            const badge = badgeFor[path];
            return (
              <NavLink key={path} to={path} className={({ isActive }) => isActive || (path === paths.ideas && pathname.startsWith(paths.studio)) ? "active" : ""}>
                <Icon size={19} /><span>{label}</span>
                {badge && badge !== "0" && <em className="nav-badge">{badge}</em>}
              </NavLink>
            );
          })}
        </nav>

        {/* Streak and coins live here rather than only on Progress, because the
            point of a rhythm is that you can see it without going to look. */}
        <div className="sidebar__stats">
          <div><Flame size={15} /><strong>{view.streak}</strong><small>day rhythm</small></div>
          <div><Trophy size={15} /><strong>{view.coins}</strong><small>coins</small></div>
        </div>

        <div className="sidebar__account">
          <NavLink to={paths.settings} className={linkClass}>
            <span className="avatar">{(state.profile?.displayName ?? "You").slice(0, 2).toUpperCase()}</span>
            <span>
              <strong>{state.profile?.displayName ?? "Your profile"}</strong>
              <small>{state.profile?.niche ?? "Set up"}</small>
            </span>
            <Settings2 size={16} />
          </NavLink>
        </div>
      </aside>

      <div className="app-main">
        <header className="mobile-header">
          <div className="brand__mark"><img src="/creator-compass-logo.svg" alt="" /></div>
          <strong>Creator Compass</strong>
          <span className="mobile-streak"><Flame size={14} /> {view.streak}</span>
        </header>

        {/* Keyed on the top-level path so the enter animation replays per tab,
            but not when a sub-surface such as a drawer opens. */}
        <main className="content">
          <div key={pathname.split("/")[1]} className="page-enter"><Outlet /></div>
        </main>

        <nav className="mobile-nav">
          {NAV.map(([path, label, Icon]) => (
            <NavLink key={path} to={path} className={({ isActive }) => isActive || (path === paths.ideas && pathname.startsWith(paths.studio)) ? "active" : ""}>
              <Icon size={18} /><span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  );
}
