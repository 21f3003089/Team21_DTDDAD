import { ArrowRight, CalendarCheck, ShieldCheck, WandSparkles } from "lucide-react";
import { Button } from "../components/ui";

export function Welcome({ onStart }: {onStart: () => void}) {
  return (
    <div className="welcome">
      <div className="welcome__copy">
        <span className="eyebrow">Your next step, made clear</span>
        <h1>Create with less pressure.<br />Publish with more confidence.</h1>
        <p>Creator Compass turns your goals, ideas, and available time into a practical path you can actually follow.</p>
        <Button onClick={onStart}>Build my creator path <ArrowRight size={18} /></Button>
        <div className="trust-row"><ShieldCheck size={16} /> Your ideas and practice attempts remain private.</div>
      </div>
      <div className="welcome__visual">
        <div className="visual-card visual-card--main">
          <span>Today · 20 minutes</span><h3>Shape your next useful post</h3>
          <div className="visual-progress"><i /></div>
          <div className="visual-task"><WandSparkles size={18} /><div><strong>Turn one observation into a hook</strong><small>AI-assisted, still authentically yours</small></div></div>
          <div className="visual-task"><CalendarCheck size={18} /><div><strong>Fit it around Saturday</strong><small>Three small production blocks</small></div></div>
        </div>
        <div className="floating-pill">6 day rhythm 🔥</div>
      </div>
    </div>
  );
}
