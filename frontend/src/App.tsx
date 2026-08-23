import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AppShell } from "./components/AppShell";
import { Home } from "./pages/Home";
import { Ideas } from "./pages/Ideas";
import { Onboarding } from "./pages/Onboarding";
import { Plan } from "./pages/Plan";
import { Practice } from "./pages/Practice";
import { Progress } from "./pages/Progress";
import { Reflect } from "./pages/Reflect";
import { Review } from "./pages/Review";
import { Settings } from "./pages/Settings";
import { Studio } from "./pages/Studio";
import { Welcome } from "./pages/Welcome";
import { landingPath, paths, RequireProfile } from "./routes";
import { useCompass } from "./store/store";
import { snapshot } from "./store/selectors";
import { useMemo } from "react";

/**
 * Routing only. There is no data fetching here because there is no server —
 * every screen reads the same store, so a change made in one tab is already
 * true in the others by the time you arrive.
 */
export default function App() {
  const { state } = useCompass();
  const location = useLocation();
  const view = useMemo(() => snapshot(state), [state]);

  return (
    <Routes>
      <Route path="/" element={<Navigate to={landingPath(state)} replace />} />

      <Route element={<RequireProfile state={state} />}>
        <Route path={paths.welcome} element={<Welcome />} />
        <Route path={paths.onboarding} element={<Onboarding />} />

        <Route element={<AppShell pathname={location.pathname} />}>
          <Route path={paths.home} element={<Home />} />
          <Route path={paths.plan} element={<Plan />} />
          <Route path={paths.ideas} element={<Ideas />} />
          <Route path={paths.studio} element={<Studio />} />
          <Route path={paths.practice} element={<Practice />} />
          <Route path={paths.progress} element={<Progress />} />
          <Route path={paths.reflect} element={<Reflect />} />
          <Route path={paths.settings} element={<Settings />} />
          {/* Mid-cycle there is nothing to review, so the address stays real but
              sends you back to the work rather than rendering an empty page. */}
          <Route
            path={paths.review}
            element={view.status?.needsReview ? <Review /> : <Navigate to={paths.plan} replace />}
          />
        </Route>
      </Route>

      {/* An unknown or stale path lands somewhere real instead of nothing. */}
      <Route path="*" element={<Navigate to={landingPath(state)} replace />} />
    </Routes>
  );
}
