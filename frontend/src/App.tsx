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
import { PrePublish, PrivateFeedback, PrivatePractice, Published, RecoveryMode } from "./screens/CreatorJourney";
import { ContentDirection, LighterPlan, PlatformPulseScreen, Reschedule } from "./screens/FlowScreens";
import type { Direction, IdeaRecord, PracticeFeedback, PulseSignal, View } from "./types";

export default function App() {
  const auth = useAuth();
  const { data, merge, loading, connection } = useCreatorData(Boolean(auth.user));
  const stored = localStorage.getItem("creator-view") as View | null;
  const [view, setView] = useState<View>(stored || "welcome");
  const [directionSource, setDirectionSource] = useState<{idea: IdeaRecord; signal?: PulseSignal} | null>(null);
  const [practiceFeedback, setPracticeFeedback] = useState<PracticeFeedback | null>(null);
  const navigate = (next: View) => { setView(next); localStorage.setItem("creator-view", next); };
  if (auth.loading || (auth.user && loading)) return <LoadingScreen />;
  if (!auth.user) return <Login onLogin={auth.login} onRegister={auth.register} />;
  if (view === "welcome") return <Welcome onStart={() => navigate(data.profile ? "home" : "onboarding")} />;
  if (!data.profile || !data.roadmap || view === "onboarding") return <Onboarding onComplete={({ profile, roadmap }) => { merge({ profile, roadmap }); navigate("roadmap"); }} />;

  const currentProject = data.projects.find((project) => project.id === data.focusProjectId) || data.projects.find((project) => project.status !== "archived");

  const screens = {
    home: <Home data={data} setView={navigate} />,
    roadmap: <Roadmap roadmap={data.roadmap} profile={data.profile} onRoadmapChange={(roadmap) => merge({ roadmap })} />,
    ideas: <Ideas data={data} merge={merge} onOpenPulse={() => navigate("pulse")} onBuildDirections={(idea, signal) => { setDirectionSource({ idea, signal }); navigate("direction"); }} onPlan={async (direction: Direction) => { const project = await api.createPlan(direction); merge({ projects: [project, ...data.projects], focusProjectId: project.id }); navigate("planner"); }} />,
    planner: <Planner projects={data.projects} focusProjectId={data.focusProjectId} onStateChange={merge} setView={navigate} />,
    progress: <Progress data={data} setView={navigate} />,
    pulse: <PlatformPulseScreen data={data} merge={merge} setView={navigate} onBuildDirections={(idea, signal) => { setDirectionSource({ idea, signal }); navigate("direction"); }} />,
    direction: <ContentDirection source={directionSource} setView={navigate} onPlan={async (direction: Direction) => { const project = await api.createPlan(direction); merge({ projects: [project, ...data.projects], focusProjectId: project.id }); navigate("planner"); }} />,
    practice: <PrivatePractice project={currentProject} setView={navigate} onFeedback={setPracticeFeedback} />,
    feedback: <PrivateFeedback feedback={practiceFeedback} setView={navigate} />,
    prepublish: <PrePublish project={currentProject} setView={navigate} onPublished={(rewards) => merge({ rewards })} />,
    recovery: <RecoveryMode project={currentProject} setView={navigate} />,
    reschedule: <Reschedule project={currentProject} setView={navigate} onProjectChange={(project) => merge({ projects: data.projects.map((item) => item.id === project.id ? project : item) })} />,
    lighterplan: <LighterPlan project={currentProject} setView={navigate} />,
    published: <Published setView={navigate} />,
  };
  return <AppShell view={view} setView={navigate} username={auth.user.username} onLogout={auth.logout}>{screens[view]}</AppShell>;
}
