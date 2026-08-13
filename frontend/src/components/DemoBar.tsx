import { FlaskConical, RotateCcw } from "lucide-react";
import { useState } from "react";
import { api } from "../api/client";

/**
 * Visible only when the backend reports `liveAI: false`.
 *
 * Two jobs. It tells the truth — `docs/AI_SECURITY.md` requires that canned
 * content is never passed off as model output, and a health flag nobody renders
 * does not satisfy that. And it gives the journey a way back to the start,
 * because onboarding is guarded behind "no profile yet" and is otherwise
 * unreachable once you have completed it.
 *
 * It disappears the moment a real provider is configured, so it cannot ship
 * into a live deployment by accident.
 */
export function DemoBar() {
  const [working, setWorking] = useState(false);

  async function restartJourney() {
    setWorking(true);
    try {
      await api.reset();
      // Full reload so every hook re-reads a genuinely empty store, rather than
      // navigating with stale state still in memory.
      window.location.assign("/onboarding");
    } catch {
      setWorking(false);
    }
  }

  return (
    <div className="demo-bar" role="status">
      <span className="demo-bar__tag"><FlaskConical size={13} /> Demo mode</span>
      <span className="demo-bar__note">AI responses are canned, not generated.</span>
      <button onClick={restartJourney} disabled={working}>
        <RotateCcw size={13} /> {working ? "Clearing…" : "Restart journey"}
      </button>
    </div>
  );
}
