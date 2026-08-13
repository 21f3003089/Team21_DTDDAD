import { Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { api } from "./api/client";
import { AppShell } from "./components/AppShell";
import { DemoBar } from "./components/DemoBar";
import { LoadingScreen } from "./components/ui";
import { useCreatorData } from "./hooks/useCreatorData";
import { useAuth } from "./hooks/useAuth";
import { CycleReview } from "./pages/CycleReview";
import { Home } from "./pages/Home";
import { Ideas } from "./pages/Ideas";
import { Onboarding } from "./pages/Onboarding";
import { Planner } from "./pages/planner";
import { Progress } from "./pages/Progress";
import { Roadmap } from "./pages/Roadmap";
import { Settings } from "./pages/Settings";
import { Welcome } from "./pages/Welcome";
import { Login } from "./pages/Login";
import { landingPath, paths, RequireAuth, RequireProfile } from "./routes";
import type { Direction } from "./types";

export default function App() {
  const auth = useAuth();
  const { data, merge, applyMutation, refresh, loading, connection } = useCreatorData(Boolean(auth.user));
  const navigate = useNavigate();
  const location = useLocation();
  const intendedPath = (location.state as { from?: string } | null)?.from;

  if (auth.loading || (auth.user && loading)) return <LoadingScreen />;

  if (!auth.user) {
    // One screen, but still routed: a bookmarked deep link survives the login
    // round trip because RequireAuth stashes it in location state.
    return (
      <Routes>
        <Route path={paths.login} element={<Login onLogin={auth.login} />} />
        <Route path="*" element={<RequireAuth authenticated={false}><Login onLogin={auth.login} /></RequireAuth>} />
      </Routes>
    );
  }

  return (
    <>
      {connection && !connection.liveAI && <DemoBar />}
      <Routes>
      <Route path="/" element={<Navigate to={landingPath(data)} replace />} />
      {/* Just signed in: return them to whatever they were trying to reach. */}
      <Route path={paths.login} element={<Navigate to={intendedPath ?? landingPath(data)} replace />} />
      <Route element={<RequireProfile data={data} />}>
        <Route
          path={paths.welcome}
          element={<Welcome onStart={() => navigate(data.profile ? paths.home : paths.onboarding)} />}
        />
        <Route
          path={paths.onboarding}
          element={
            <Onboarding
              themes={data.themes}
              onComplete={(result) => {
                merge({ profile: result.profile, roadmap: result.roadmap });
                applyMutation(result);
                navigate(paths.roadmap);
              }}
            />
          }
        />
        <Route
          element={
            <AppShell username={auth.user.username} onLogout={auth.logout} pathname={location.pathname} />
          }
        >
          <Route path={paths.home} element={<Home data={data} />} />
          <Route path={paths.roadmap} element={<Roadmap data={data} applyMutation={applyMutation} />} />
          <Route
            path={paths.settings}
            element={
              data.profile
                ? <Settings profile={data.profile} themes={data.themes} projects={data.projects} cycle={data.cycle} applyMutation={applyMutation} onProfileChange={(profile) => merge({ profile })} />
                : <Navigate to={paths.onboarding} replace />
            }
          />
          <Route
            path={paths.ideas}
            element={
              <Ideas
                data={data}
                merge={merge}
                applyMutation={applyMutation}
                onPlan={async (direction: Direction, sourceIdeaId: string | null) => {
                  const result = await api.createPlan(direction, sourceIdeaId);
                  applyMutation({ ...result, project: result.record });
                  navigate(paths.planner);
                }}
              />
            }
          />
          <Route
            path={`${paths.planner}/*`}
            element={
              <Planner
                data={data}
                applyMutation={applyMutation}
                onPublished={() => navigate(paths.progress)}
              />
            }
          />
          <Route path={paths.progress} element={<Progress data={data} />} />
          {/* Mid-cycle there is nothing to review, so the address stays real
              but sends you back to the work rather than rendering an empty page. */}
          <Route
            path={paths.review}
            element={
              data.cycleReview
                ? <CycleReview
                    review={data.cycleReview}
                    profile={data.profile}
                    carriedForward={data.carriedForward}
                    applyMutation={applyMutation}
                  />
                : <Navigate to={paths.roadmap} replace />
            }
          />
        </Route>
      </Route>
      {/* An unknown or stale path lands somewhere real instead of rendering nothing. */}
      <Route path="*" element={<Navigate to={landingPath(data)} replace />} />
      </Routes>
    </>
  );
}
