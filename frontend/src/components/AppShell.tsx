import { BarChart3, Compass, Home, Lightbulb, ListTodo, Sparkles } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { LogOut as LogOutIcon, Settings2 } from "lucide-react";
import { paths } from "../routes";

const nav: Array<[string, string, LucideIcon]> = [
  [paths.home, "Home", Home],
  [paths.roadmap, "Roadmap", Compass],
  [paths.ideas, "Ideas", Lightbulb],
  [paths.planner, "Planner", ListTodo],
  [paths.progress, "Progress", BarChart3],
];

const linkClass = ({ isActive }: { isActive: boolean }) => (isActive ? "active" : "");

export function AppShell({ username, onLogout, pathname }: { username: string; onLogout: () => Promise<void>; pathname: string }) {
  const navigate = useNavigate();
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <button className="brand" onClick={() => navigate(paths.home)}>
          <span className="brand__mark"><Sparkles size={20} /></span>
          <span><strong>Creator Compass</strong><small>Create with clarity</small></span>
        </button>
        <nav>
          {nav.map(([path, label, Icon]) => (
            <NavLink key={path} to={path} className={linkClass}>
              <Icon size={19} /><span>{label}</span>
            </NavLink>
          ))}
        </nav>
        {/* The avatar used to be a bare logout button: one stray click ended the
            session, and nothing anywhere linked to Settings. */}
        <div className="sidebar__account">
          <NavLink to={paths.settings} className={linkClass}>
            <span className="avatar">{username.slice(0, 2).toUpperCase()}</span>
            <span><strong>{username}</strong><small>Profile &amp; settings</small></span>
            <Settings2 size={16} />
          </NavLink>
          <button className="sidebar__logout" onClick={onLogout} aria-label="Log out"><LogOutIcon size={16} /></button>
        </div>
      </aside>
      <div className="app-main">
        <header className="mobile-header">
          <div className="brand__mark"><Sparkles size={18} /></div>
          <strong>Creator Compass</strong>
          <button className="avatar" aria-label="Log out" onClick={onLogout}>{username.slice(0, 2).toUpperCase()}</button>
        </header>
        {/* Keyed on the top-level path so the enter animation replays per tab,
            but not when a planner sub-surface such as a task drawer opens. */}
        <main className="content"><div key={pathname.split("/")[1]} className="page-enter"><Outlet /></div></main>
        <nav className="mobile-nav">
          {nav.map(([path, label, Icon]) => (
            <NavLink key={path} to={path} className={linkClass}>
              <Icon size={19} /><span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  );
}
