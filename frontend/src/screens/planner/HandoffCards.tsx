import { ChevronDown, LifeBuoy, Mic, Sparkles, ThumbsUp, Wrench } from "lucide-react";
import { useState } from "react";
import { Button, Card, ErrorBanner } from "../../components/ui";
import { usePracticeTake } from "../../hooks/usePracticeTake";
import { PrePublishPanel } from "./PrePublishPanel";
import type { MutationEnvelope, PracticeRecord, Project } from "../../types";

/**
 * Layout note: these three tools have wildly different natural heights — the
 * recovery card is two lines, the pre-publish panel is a whole report. Laying
 * them out as three equal columns stretched the short ones to the tall one's
 * height and left enormous voids. So the two compact tools share a row, and the
 * pre-publish panel spans the full width and uses its own internal columns.
 */
export function HandoffCards({ project, practices, applyMutation, onPublished, onOpenRecovery, missedCount }: {
  project: Project;
  practices: PracticeRecord[];
  applyMutation: (envelope: MutationEnvelope) => void;
  onPublished: () => void;
  onOpenRecovery: () => void;
  missedCount: number;
}) {
  return <section className="handoff-section">
    <div className="section-title"><div>
      <h2>Continue with your creator tools</h2>
      <p>These teammates take over when your production plan reaches the right moment.</p>
    </div></div>
    <RecoveryCard onOpen={onOpenRecovery} missedCount={missedCount} />
    <PracticeCard project={project} practices={practices} applyMutation={applyMutation} />
    <PrePublishPanel project={project} applyMutation={applyMutation} onPublished={onPublished} />
  </section>;
}

function RecoveryCard({ onOpen, missedCount }: { onOpen: () => void; missedCount: number }) {
  return <Card className={`tool-strip recovery-card ${missedCount ? "tool-card--attention" : ""}`}>
    <span className="tool-icon tool-icon--peach"><LifeBuoy size={18} /></span>
    <div className="tool-strip__copy">
      <span className="card-kicker">Recovery Mode</span>
      <h3>Plans can bend</h3>
      <p>{missedCount
        ? `${missedCount} block${missedCount === 1 ? " has" : "s have"} slipped past. There is a lighter way back in.`
        : "Ask for a lighter path when the week changes. Your rhythm stays intact either way."}</p>
    </div>
    {/* This button previously had no onClick whatsoever. */}
    <Button variant={missedCount ? "secondary" : "ghost"} onClick={onOpen}>
      <LifeBuoy size={16} /> {missedCount ? "See a lighter plan" : "Make this week lighter"}
    </Button>
  </Card>;
}

/**
 * Confidence Coach.
 *
 * The backend returns a transcript, strengths, improvements and a next-take
 * prompt; the old card rendered only the score and one line, and dropped the
 * whole thing on navigation because it lived in local state. Practice records
 * are persisted, so the last take is shown on arrival.
 */
function PracticeCard({ project, practices, applyMutation }: {
  project: Project;
  practices: PracticeRecord[];
  applyMutation: (envelope: MutationEnvelope) => void;
}) {
  const [showTranscript, setShowTranscript] = useState(false);
  const { toggle, recording, analysing, feedback, error } = usePracticeTake(project.id, practices, applyMutation);

  return <Card className="tool-card practice-card">
    <div className="tool-card__head">
      <span className="tool-icon tool-icon--lilac"><Mic size={18} /></span>
      <div>
        <span className="card-kicker">Confidence Coach</span>
        <h3>Practice privately</h3>
      </div>
      {feedback && <span className="tool-score">{feedback.score}<small>/100</small></span>}
    </div>
    <div className="tool-split">
      <div className="tool-split__intro">
        <p>Record one take and get delivery feedback. No one else will see the attempt.</p>
        <ErrorBanner message={error} />
        <Button variant="secondary" loading={analysing} onClick={toggle}>
          <Mic size={16} />{recording ? "Finish recording" : feedback ? "Record another take" : "Start practice"}
        </Button>
      </div>

      {feedback && <div className="practice-feedback">
      {feedback.strengths.length > 0 && <div className="feedback-group feedback-group--good">
        <span className="card-kicker"><ThumbsUp size={13} /> What worked</span>
        <ul>{feedback.strengths.map((item) => <li key={item}>{item}</li>)}</ul>
      </div>}
      {feedback.improvements.length > 0 && <div className="feedback-group feedback-group--work">
        <span className="card-kicker"><Wrench size={13} /> One thing to try</span>
        <ul>{feedback.improvements.map((item) => <li key={item}>{item}</li>)}</ul>
      </div>}
      {feedback.nextTakePrompt && <p className="next-take"><Sparkles size={14} /> {feedback.nextTakePrompt}</p>}
      {feedback.transcript && <>
        <button className="transcript-toggle" onClick={() => setShowTranscript((current) => !current)}>
          <ChevronDown size={14} className={showTranscript ? "open" : ""} /> {showTranscript ? "Hide" : "Show"} transcript
        </button>
        {showTranscript && <p className="practice-transcript">{feedback.transcript}</p>}
      </>}
      </div>}
    </div>
  </Card>;
}
