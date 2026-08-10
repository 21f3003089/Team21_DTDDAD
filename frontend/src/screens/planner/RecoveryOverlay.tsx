import { Flame, RotateCcw, Sparkles, X } from "lucide-react";
import { fromIsoDate } from "../../calendar";
import { Button, ErrorBanner } from "../../components/ui";
import { useRecoveryPlan } from "../../hooks/useRecoveryPlan";
import type { MutationEnvelope, Project } from "../../types";

/**
 * Recovery Mode, from `16-recovery.png`.
 *
 * This is the surface that used to be a card with a `<Button>` carrying no
 * `onClick` at all, while the Progress screen advertised "+20 coins" for using
 * it. The whole feature — detection, the lighter plan, the reward — is new.
 *
 * The tone is load-bearing, not decoration: the product principles require that
 * missed work "creates a lighter recovery path rather than punishment", and that
 * consistency is treated as "the ability to recover, not an unbroken streak".
 * Accepting a plan therefore excuses the missed days so the rhythm survives.
 */
export function RecoveryOverlay({ onClose, onApplied }: {
  onClose: () => void;
  onApplied: (envelope: MutationEnvelope & { projects: Project[] }) => void;
}) {
  const recovery = useRecoveryPlan(onApplied);
  const { plan, missedCount } = recovery;

  async function useLighterPlan() {
    if (await recovery.acceptPlan()) onClose();
  }

  return <div className="drawer-scrim" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <aside className="recovery-panel" aria-label="Recovery Mode">
      <header className="drawer-head">
        <div>
          <span className="card-kicker">A plan changed—not your potential</span>
          <h2>{plan?.headline || (recovery.loading ? "Looking at your week…" : "Let's make the restart lighter.")}</h2>
        </div>
        <button className="drawer-close" onClick={onClose} aria-label="Close recovery"><X size={18} /></button>
      </header>

      <div className="drawer-body">
        <ErrorBanner message={recovery.error} onClose={recovery.clearError} />

        {recovery.status && !plan && <>
          <p className="recovery-lead">Nothing has slipped — every block is either done or still ahead of you.</p>
          <div className="recovery-rhythm"><Flame size={18} /><div>
            <strong>Your {recovery.streak}-day rhythm is intact</strong>
            <small>Come back any time the week gets away from you.</small>
          </div></div>
          <Button variant="secondary" onClick={onClose}><Sparkles size={15} /> Back to the calendar</Button>
        </>}

        {plan && <>
          <p className="recovery-lead">
            You missed {missedCount} planned block{missedCount === 1 ? "" : "s"}. Your creator rhythm is
            protected while you choose a realistic comeback.
          </p>

          <div className="recovery-suggestion">
            <span className="card-kicker"><RotateCcw size={14} /> Suggested comeback</span>
            <p>{plan.rationale}</p>
            {plan.copySource === "template" && <small className="recovery-degraded">
              Written from a template — the writing assistant was unavailable just now.
            </small>}
          </div>

          <div className="recovery-blocks-head">
            <h3>Adjusted blocks</h3>
            <span>{plan.totalMinutes} min on {plan.dayLabel} · was {plan.originalTotalMinutes} min</span>
          </div>
          <div className="recovery-blocks">{plan.blocks.map((block) => <div key={block.taskId}>
            <strong>{block.title}</strong>
            <small>
              {new Intl.DateTimeFormat(undefined, { weekday: "long", month: "short", day: "numeric" }).format(fromIsoDate(block.scheduledDate))}
              {" · "}{block.scheduledTime}
            </small>
            <em>{block.minutes}m{block.minutes < block.originalMinutes && <span> (was {block.originalMinutes}m)</span>}</em>
          </div>)}</div>

          <div className="recovery-rhythm"><Flame size={18} /><div>
            <strong>Your {recovery.streak}-day rhythm remains intact</strong>
            <small>Recovery is part of consistency—not a failure.</small>
          </div></div>

          {recovery.alreadyAccepted && <p className="recovery-taken">
            You've already taken this lighter plan. It's on your calendar.
          </p>}
        </>}
      </div>

      {plan && !recovery.alreadyAccepted && <footer className="drawer-foot">
        <Button variant="ghost" onClick={onClose}>Reschedule original plan</Button>
        <Button loading={recovery.accepting} onClick={useLighterPlan}>Use lighter plan</Button>
      </footer>}
    </aside>
  </div>;
}
