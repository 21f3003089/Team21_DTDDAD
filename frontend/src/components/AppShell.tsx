import { BarChart3, Compass, Home, Lightbulb, ListTodo, LogOut, Mic, Sparkles } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { View } from "../types";

const nav: Array<[Extract<View, "home" | "roadmap" | "ideas" | "planner" | "practice" | "progress">, string, LucideIcon]> = [
  ["home", "Home", Home],
  ["roadmap", "Roadmap", Compass],
  ["ideas", "Ideas", Lightbulb],
  ["planner", "Planner", ListTodo],
  ["practice", "Private Practice", Mic],
  ["progress", "Progress", BarChart3],
];

export function AppShell({ view, setView, username, onLogout, children }: {view: View; setView: (view: View) => void; username: string; onLogout: () => Promise<void>; children: ReactNode}) {
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <button className="brand" onClick={() => setView("home")}>
          <span className="brand__mark"><Sparkles size={20} /></span>
          <span><strong>Creator Compass</strong><small>Create with clarity</small></span>
        </button>
        <nav>
          {nav.map(([id, label, Icon]) => (
            <button key={id} className={view === id ? "active" : ""} onClick={() => setView(id)}>
              <Icon size={19} /><span>{label}</span>
            </button>
          ))}
        </nav>
        <button className="sidebar__logout" onClick={onLogout}>
          <span className="avatar">{username.slice(0, 2).toUpperCase()}</span>
          <span><strong>{username}</strong><small>Log out</small></span><LogOut size={17} />
        </button>
      </aside>
      <div className="app-main">
        <header className="mobile-header">
          <div className="brand__mark"><Sparkles size={18} /></div>
          <strong>Creator Compass</strong>
          <button className="avatar" aria-label="Log out" onClick={onLogout}>{username.slice(0, 2).toUpperCase()}</button>
        </header>
        <main className="content">{children}</main>
        <nav className="mobile-nav">
          {nav.map(([id, label, Icon]) => (
            <button key={id} className={view === id ? "active" : ""} onClick={() => setView(id)}>
              <Icon size={19} /><span>{label}</span>
            </button>
          ))}
        </nav>
      </div>
    </div>
  );
}
