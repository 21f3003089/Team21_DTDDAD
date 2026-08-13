import { ArrowRight, CalendarRange, Mic, Rocket } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "../components/ui";
import { CreatorBot } from "../components/CreatorBot";
import { paths } from "../routes";

/** First run. States the promise in one sentence, then gets out of the way. */
export function Welcome() {
  const navigate = useNavigate();
  return (
    <div className="welcome">
      <div className="welcome__copy">
        <span className="eyebrow">Creator Compass</span>
        <h1>Stop planning to start. Start.</h1>
        <p>
          Four weeks, three pieces published, and a rhythm you can actually keep — built around the
          hours you really have, not the ones you wish you had.
        </p>
        <ul className="welcome__points">
          <li><CalendarRange size={17} /> <span>A four-week plan made from your answers, not a template</span></li>
          <li><Mic size={17} /> <span>Private practice with a delivery score, before anyone sees you</span></li>
          <li><Rocket size={17} /> <span>A check that reads your draft, and never predicts your views</span></li>
        </ul>
        <Button onClick={() => navigate(paths.onboarding)}>Build my four weeks <ArrowRight size={17} /></Button>
        <small className="welcome__note">Everything stays on this device. No account, no server.</small>
      </div>
      <div className="welcome__visual"><CreatorBot mood="planning" /></div>
    </div>
  );
}
