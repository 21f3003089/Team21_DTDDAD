import { useState } from "react";
import { api } from "./api/client";
import { AppShell } from "./components/AppShell";
import { LoadingScreen } from "./components/ui";
import { useCreatorData } from "./hooks/useCreatorData";
import { useAuth } from "./hooks/useAuth";
import { Home } from "./screens/Home";
import { Ideas } from "./screens/Ideas";
import { Onboarding } from "./screens/Onboarding";
import { Planner } from "./screens/Planner";
import { Progress } from "./screens/Progress";
import { Roadmap } from "./screens/Roadmap";
import { Welcome } from "./screens/Welcome";
import { Login } from "./screens/Login";
import type { Direction, View } from "./types";

export default function App() {
  const auth = useAuth();
  const { data, merge, loading, connection } = useCreatorData(Boolean(auth.user));
  const stored = localStorage.getItem("creator-view") as View | null;
  const [view, setView] = useState<View>(stored || "welcome");
  const navigate = (next: View) => {
    if (next === view) return;
    const update = () => { setView(next); localStorage.setItem("creator-view", next); };
    const motionSafe = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const transitionDocument = document as Document & { startViewTransition?: (callback: () => void) => unknown };
    if (motionSafe && transitionDocument.startViewTransition) transitionDocument.startViewTransition(update);
    else update();
  };
  if (auth.loading || (auth.user && loading)) return <LoadingScreen />;
  if (!auth.user) return <Login onLogin={auth.login} />;
  if (view === "welcome") return <Welcome onStart={() => navigate(data.profile ? "home" : "onboarding")} />;
  if (!data.profile || !data.roadmap || view === "onboarding") return <Onboarding onComplete={({ profile, roadmap }) => { merge({ profile, roadmap }); navigate("roadmap"); }} />;

  const screens = {
    home: <Home data={data} setView={navigate} />,
    roadmap: <Roadmap roadmap={data.roadmap} profile={data.profile} onRoadmapChange={(roadmap) => merge({ roadmap })} />,
    ideas: <Ideas data={data} merge={merge} onPlan={async (direction: Direction) => { const project = await api.createPlan(direction); merge({ projects: [project, ...data.projects] }); navigate("planner"); }} />,
    planner: <Planner projects={data.projects} focusProjectId={data.focusProjectId} onStateChange={merge} onPublished={() => { merge({ rewards: { ...data.rewards, coins: data.rewards.coins + 40, streak: data.rewards.streak + 1, badges: [...new Set([...data.rewards.badges, "First Publish"])] } }); navigate("progress"); }} />,
    progress: <Progress data={data} setView={navigate} />,
  };
  return <AppShell view={view} setView={navigate} username={auth.user.username} onLogout={auth.logout}>{screens[view]}</AppShell>;
}
