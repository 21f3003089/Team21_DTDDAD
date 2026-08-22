import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowRight, CheckCircle2, Clock3, ImagePlus, Lightbulb, Plus, RefreshCw,
  RotateCcw, Sparkles, TrendingUp, X,
} from "lucide-react";
import { Button, Card, EmptyState, PageHeader, SectionTitle, Toast } from "../components/ui";
import { SUBSTANCE_FLOOR, substanceHint, substanceOf } from "../data/analyse";
import { capturePrompt, PULSE_DISCLAIMER, pulseSignals } from "../data/pulse";
import { useCompass } from "../store/store";
import { snapshot } from "../store/selectors";
import { paths } from "../routes";
import type { Idea } from "../types";

/**
 * The Idea Vault: capture, develop, and see what became of everything.
 *
 * The Vault's old failure was that it was write-only — ideas went in and
 * nothing came back, so an idea already published looked identical to one
 * nobody had opened. Three sections fix that, and each one answers a different
 * question: what can I use, what am I making, and what did I already make.
 *
 * Choosing an angle here is the moment an idea becomes a piece in the plan.
 * That single action is the join between this tab and the rest of the app.
 */
export function Ideas() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { state, dispatch } = useCompass();
  const view = useMemo(() => snapshot(state), [state]);

  const [text, setText] = useState("");
  const [image, setImage] = useState<string | null>(null);
  const [promptSeed, setPromptSeed] = useState(0);
  const [pulseSeed, setPulseSeed] = useState(0);
  const [showPulse, setShowPulse] = useState(false);
  const [openIdea, setOpenIdea] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const openAfterCapture = useRef(false);

  const substance = substanceOf(text, Boolean(image));
  const canSave = substance >= SUBSTANCE_FLOOR;
  const prompt = useMemo(() => capturePrompt(state, promptSeed), [state, promptSeed]);
  const signals = useMemo(() => (showPulse ? pulseSignals(state, pulseSeed) : []), [state, showPulse, pulseSeed]);

  const waiting = state.ideas.filter((idea) => idea.status === "captured");
  const making = state.ideas.filter((idea) => idea.status === "in-production");
  const made = state.ideas.filter((idea) => idea.status === "published");
  const parked = state.ideas.filter((idea) => idea.status === "parked");

  useEffect(() => {
    const active = state.pieces.find((piece) => !piece.publishedAt);
    if (active && searchParams.get("vault") !== "1") { navigate(paths.studio, { replace: true }); return; }
    const requested = searchParams.get("idea");
    if (requested && waiting.some((idea) => idea.id === requested)) setOpenIdea(requested);
    else if (!active && view.next?.milestone.type === "develop" && waiting[0]) setOpenIdea(waiting[0].id);
  }, [state.pieces, searchParams, navigate, waiting, view.next?.milestone.type]);

  useEffect(() => {
    if (!openAfterCapture.current || !waiting[0]) return;
    openAfterCapture.current = false;
    setOpenIdea(waiting[0].id);
    window.setTimeout(() => document.getElementById(`idea-${waiting[0].id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 80);
  }, [waiting]);

  function flash(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(null), 2600);
  }

  function capture() {
    if (!canSave) return;
    dispatch({ type: "captureIdea", text: text.trim(), image });
    openAfterCapture.current = true;
    setText("");
    setImage(null);
    flash("Saved to your Vault");
  }

  function readImage(file: File | undefined) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => { if (typeof reader.result === "string") setImage(reader.result); };
    reader.readAsDataURL(file);
  }

  function chooseAngle(idea: Idea, index: number) {
    dispatch({ type: "chooseAngle", ideaId: idea.id, angleIndex: index });
    setOpenIdea(null);
    navigate(paths.studio);
  }

  return <>
    {toast && <Toast message={toast} />}

    <div className="create-journey" aria-label="Create flow">
      <span className="active"><i>1</i><strong>Capture</strong></span><b/><span><i>2</i><strong>Choose angle</strong></span><b/><span><i>3</i><strong>Draft</strong></span><b/><span><i>4</i><strong>Check</strong></span><b/><span><i>5</i><strong>Publish</strong></span>
    </div>

    <PageHeader
      eyebrow="Create · Step 1 of 5"
      title="Start with the thought. Leave with a published piece."
      description="Capture one observation below. Its angles open automatically, then the same Create flow carries it through drafting, checking, and publishing."
      action={
          <Button variant="ghost" onClick={() => { setShowPulse(!showPulse); setPulseSeed(pulseSeed + 1); }}>
          <TrendingUp size={16} /> {showPulse ? "Hide" : "Show"} opportunities
        </Button>
      }
    />

    <div className="ideas-layout">
      <div className="ideas-main">
        <Card className="capture-card">
          <div className="capture-card__title">
            <span><Plus size={18} /></span>
            <div>
              <strong>Capture a thought</strong>
              <small>Save the raw observation here—not the finished script. You will choose an angle and draft it next.</small>
            </div>
          </div>

          <button className="capture-prompt" onClick={() => setPromptSeed(promptSeed + 1)}>
            <Sparkles size={14} /> {prompt}
            <em><RefreshCw size={12} /> another</em>
          </button>

          <div className="capture-composer">
            <textarea
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder="A question, observation, story, or something you noticed…"
            />
            <button
              type="button"
              className={`visual-drop ${image ? "has-image" : ""}`}
              onClick={() => fileRef.current?.click()}
            >
              {image
                ? <>
                    <img src={image} alt="Selected visual" />
                    <span onClick={(event) => { event.stopPropagation(); setImage(null); }}><X size={14} /></span>
                  </>
                : <><ImagePlus size={21} /><strong>Add visual</strong><small>Photo or screenshot</small></>}
            </button>
          </div>
          <input ref={fileRef} hidden type="file" accept="image/*" onChange={(event) => readImage(event.target.files?.[0])} />

          {/* A substance floor, not a word count. "a" used to satisfy the
              roadmap's "capture a real observation" milestone, which made that
              promise false at the very first step. */}
          <div className="capture-footer">
            <div className="substance">
              <div className="substance__track"><i style={{ width: `${substance}%` }} className={canSave ? "ok" : ""} /></div>
              <small>{substanceHint(substance)}</small>
            </div>
            <Button disabled={!canSave} onClick={capture}>Save and show angles</Button>
          </div>
        </Card>

        <SectionTitle
          title="Ready to make"
          sub={`${waiting.length} waiting · ${making.length} in production · ${made.length} published`}
        />
        {waiting.length === 0 ? (
          <EmptyState
            icon={<Lightbulb size={22} />}
            title="Nothing waiting"
            body={made.length || making.length
              ? "Everything you have captured is being made or is already out. Capture another when one turns up."
              : "Capture the first thing someone asked you about. Two sentences is enough."}
          />
        ) : (
          <div className="idea-grid">
            {waiting.map((idea) => (
              <IdeaCard
                key={idea.id} idea={idea}
                open={openIdea === idea.id}
                onToggle={() => setOpenIdea(openIdea === idea.id ? null : idea.id)}
                onChoose={(index) => chooseAngle(idea, index)}
                onPark={() => { dispatch({ type: "parkIdea", ideaId: idea.id }); flash("Parked — it stays in your Vault"); }}
              />
            ))}
          </div>
        )}

        {making.length > 0 && <>
          <SectionTitle title="In production" sub="Being made right now in the Studio." />
          <div className="idea-grid">
            {making.map((idea) => (
              <IdeaCard key={idea.id} idea={idea} open={false} onToggle={() => navigate(paths.studio)}
                onChoose={() => navigate(paths.studio)} onPark={() => undefined} />
            ))}
          </div>
        </>}

        {made.length > 0 && <>
          <SectionTitle title="Made" sub="Kept so you can build on them, not repeat them." />
          <div className="idea-grid">
            {made.map((idea) => (
              <IdeaCard key={idea.id} idea={idea} open={false} onToggle={() => undefined}
                onChoose={() => undefined} onPark={() => undefined} />
            ))}
          </div>
        </>}

        {parked.length > 0 && <>
          <SectionTitle title="Parked" sub="Not now — but not deleted either." />
          <div className="idea-grid">
            {parked.map((idea) => (
              <Card key={idea.id} className="idea-card idea-card--parked">
                <h3>{idea.title}</h3>
                <Button variant="ghost" onClick={() => dispatch({ type: "reopenIdea", ideaId: idea.id })}>
                  <RotateCcw size={14} /> Bring it back
                </Button>
              </Card>
            ))}
          </div>
        </>}
      </div>

      <aside className="ideas-aside">
        <Card className="pulse-card">
          <TrendingUp size={20} />
          <span className="card-kicker">Platform Pulse</span>
          <h3>Built from your own Vault</h3>
          <p className="pulse-note">{PULSE_DISCLAIMER}</p>
          {!showPulse && (
            <Button variant="dark" onClick={() => setShowPulse(true)}>Show opportunities</Button>
          )}
          {showPulse && signals.map((signal) => (
            <article className="signal" key={signal.id}>
              <div className="signal__head">
                <span className="signal__fit">{signal.fit}% fit</span>
                <em>{signal.kind}</em>
              </div>
              <strong>{signal.title}</strong>
              <small>{signal.why}</small>
              <p>{signal.suggestion}</p>
              <div className="signal__foot">
                <span><Clock3 size={12} /> ~{signal.effortMinutes} min</span>
                <button onClick={() => { dispatch({ type: "saveSignal", signal }); flash("Added to your Vault"); }}>
                  <Lightbulb size={13} /> Save to Vault
                </button>
              </div>
            </article>
          ))}
          {showPulse && signals.length === 0 && (
            <p className="pulse-empty">Nothing new right now. Capture an idea and fresh angles appear here.</p>
          )}
          {showPulse && (
            <button className="pulse-refresh" onClick={() => setPulseSeed(pulseSeed + 1)}>
              <RefreshCw size={13} /> Suggest different ones
            </button>
          )}
        </Card>

        {view.next?.milestone.type === "capture" && (
          <Card className="aside-nudge">
            <span className="card-kicker">This week</span>
            <p>{view.next.milestone.title} — {view.next.milestone.detail}</p>
          </Card>
        )}
      </aside>
    </div>
  </>;
}

function IdeaCard({ idea, open, onToggle, onChoose, onPark }: {
  idea: Idea; open: boolean; onToggle: () => void;
  onChoose: (index: number) => void; onPark: () => void;
}) {
  const made = idea.status === "published";
  const making = idea.status === "in-production";

  return (
    <Card id={`idea-${idea.id}`} className={`idea-card ${made ? "idea-card--made" : ""} ${making ? "idea-card--making" : ""}`}>
      {idea.image && <img className="idea-card__image" src={idea.image} alt="" />}
      <div className="idea-card__meta">
        <span className="card-kicker">{idea.source === "pulse" ? "From Pulse" : idea.kind}</span>
        {made && <span className="idea-card__flag"><CheckCircle2 size={13} /> Published</span>}
        {making && <span className="idea-card__flag idea-card__flag--making">In the Studio</span>}
      </div>

      <h3>{idea.title}</h3>
      <p>{idea.summary}</p>
      <div className="tag-row">{(idea.themes ?? []).map((theme) => <span key={theme}>{theme}</span>)}</div>

      {!made && !making && <>
        <div className="idea-card__actions">
          <Button variant="secondary" onClick={onToggle}>
            <Sparkles size={15} /> {open ? "Hide angles" : "Show 3 angles"}
          </Button>
          <button className="idea-card__park" onClick={onPark}>Not now</button>
        </div>

        {open && (
          <div className="angle-list">
            <p className="angle-help"><strong>An angle is the specific way you tell the idea.</strong> Pick the version you would stop scrolling for. The time shown is an estimated total to draft and prepare it.</p>
            {idea.angles.map((angle, index) => (
              <button key={angle.title} className="angle" onClick={() => onChoose(index)}>
                <div className="angle__head">
                  <span>{angle.format}</span>
                  <em><Clock3 size={11} /> ~{angle.effortMinutes} min</em>
                </div>
                <strong>{angle.title}</strong>
                <blockquote>“{angle.hook}”</blockquote>
                <small>{angle.why}</small>
                <span className="angle__cta">Make this one <ArrowRight size={13} /></span>
              </button>
            ))}
          </div>
        )}
      </>}

      {making && (
        <Button variant="ghost" onClick={onToggle}>Open in the Studio <ArrowRight size={14} /></Button>
      )}
    </Card>
  );
}
