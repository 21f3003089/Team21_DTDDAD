import { AlertTriangle, CheckCircle2, PartyPopper, Send, ShieldCheck, Sparkles, WandSparkles } from "lucide-react";
import { Button, Card, ErrorBanner } from "../../components/ui";
import { useProjectDraft } from "../../hooks/useProjectDraft";
import type { MutationEnvelope, PrePublishResult, Project } from "../../types";

const PASSING_SCORE = 70;

const CHECK_LABELS: Record<string, string> = {
  hook: "Hook",
  clarity: "Clarity",
  audienceFit: "Audience fit",
  caption: "Caption",
};

/**
 * Draft → check → publish.
 *
 * Three things were broken here and all three mattered:
 *
 * 1. The draft was `useState("")` inside a component the shell unmounts on every
 *    navigation, so leaving the Planner threw it away. It is now persisted.
 * 2. The check response was ~60% discarded — four per-dimension critiques, a
 *    suggested revision and a safety note were fetched and never rendered, so
 *    the creator was told "Revise and check again" with nothing to act on.
 * 3. Publishing was gated on `check.ready` with no override, so an unlucky draft
 *    made the Progress screen unreachable and the badge unobtainable.
 *
 * Laid out as a full-width panel with the draft and the report side by side:
 * they are read together, and as a narrow column the report became an extremely
 * tall scroll next to two mostly-empty cards.
 */
export function PrePublishPanel({ project, applyMutation, onPublished }: {
  project: Project;
  applyMutation: (envelope: MutationEnvelope) => void;
  onPublished: () => void;
}) {
  const {
    draft, setDraft, saved, published, check,
    runCheck, markPublished, checking, publishing, error,
  } = useProjectDraft(project, applyMutation);

  if (published) {
    return <Card className="prepublish-card prepublish-card--published">
      <div className="published-state">
        <PartyPopper size={24} />
        <div>
          <span className="card-kicker">Pre-Publish Check</span>
          <h3>Published</h3>
          <p>This project is finished. Its blocks stay on the calendar as a record of the work.</p>
        </div>
      </div>
    </Card>;
  }

  return <Card className="prepublish-card">
    <div className="tool-card__head">
      <span className="tool-icon tool-icon--lilac"><WandSparkles size={18} /></span>
      <div>
        <span className="card-kicker">Pre-Publish Check</span>
        <h3>Review before sharing</h3>
      </div>
      {check && <span className={`tool-score ${check.ready ? "tool-score--ready" : "tool-score--warn"}`}>
        {check.score}<small>/100</small>
      </span>}
    </div>
    <ErrorBanner message={error} />

    <div className="prepublish-grid">
      <div className="prepublish-draft">
        <label className="draft-field">
          <span>Your draft{saved && <em className="draft-saved">Saved</em>}</span>
          <textarea
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Paste your finished caption or script…"
          />
        </label>
        <Button loading={checking} disabled={!draft.trim()} onClick={runCheck}>
          <WandSparkles size={16} /> {check ? "Check again" : "Review draft"}
        </Button>
      </div>

      <div className="prepublish-report">
        {check
          ? <CheckReport check={check} onApplySuggestion={() => setDraft(check.suggestedRevision)} />
          : <div className="report-empty">
            <Sparkles size={20} />
            <h4>No check run yet</h4>
            <p>Paste your draft and Creator Compass will score the hook, clarity, audience fit and caption — and tell you which one needs work.</p>
          </div>}

        {check && <div className="publish-actions">
          {check.ready
            ? <Button loading={publishing} onClick={() => void markPublished(false).then((ok) => ok && onPublished())}><Send size={16} /> Mark published</Button>
            : <>
              {/* An unready check is advice, not a lock. Without this the flow
                  has no exit and the creator can never reach Progress. */}
              <Button
                variant="secondary"
                onClick={() => document.querySelector(".draft-field textarea")?.scrollIntoView({ behavior: "smooth", block: "center" })}
              >Revise the draft</Button>
              <Button variant="ghost" loading={publishing} onClick={() => void markPublished(true).then((ok) => ok && onPublished())}>
                Publish anyway
              </Button>
            </>}
        </div>}
      </div>
    </div>
  </Card>;
}

function CheckReport({ check, onApplySuggestion }: { check: PrePublishResult; onApplySuggestion: () => void }) {
  return <div className="check-report">
    <p className="check-verdict">{check.ready
      ? "Ready when you are — nothing here is blocking you."
      : "Worth another pass. The lowest score is where to start."}</p>

    <ul className="check-list">{Object.entries(check.checks).map(([key, item]) => <li key={key} className={item.score >= PASSING_SCORE ? "pass" : "warn"}>
      {item.score >= PASSING_SCORE ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
      <div><strong>{CHECK_LABELS[key] ?? key} · {item.score}</strong><small>{item.feedback}</small></div>
    </li>)}</ul>

    {check.suggestedRevision && <div className="check-suggestion">
      <span className="card-kicker">Suggested revision</span>
      <p>{check.suggestedRevision}</p>
      <Button variant="secondary" onClick={onApplySuggestion}>Use this wording</Button>
    </div>}

    {check.safetyNote && <p className="check-safety"><ShieldCheck size={14} /> {check.safetyNote}</p>}
  </div>;
}
