import {
  ArrowRight, CheckCircle2, ImagePlus, Lightbulb, Plus, RotateCcw,
  Sparkles, TrendingUp, X,
} from "lucide-react";
import { useRef, useState } from "react";
import { useIdeaVault } from "../hooks/useIdeaVault";
import { Button, Card, ErrorBanner, PageHeader } from "../components/ui";
import type {
  CreatorState, Direction, IdeaRecord, MutationEnvelope, PlatformPulse, PulseSignal,
} from "../types";

interface IdeasProps {
  data: CreatorState;
  merge: (patch: Partial<CreatorState>) => void;
  applyMutation: (envelope: MutationEnvelope) => void;
  onPlan: (direction: Direction, sourceIdeaId: string | null) => Promise<void>;
}

export function Ideas({ data, merge, applyMutation, onPlan }: IdeasProps) {
  const [text, setText] = useState("");
  const [image, setImage] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const vault = useIdeaVault(data, merge, applyMutation, onPlan);

  async function addIdea() {
    if (await vault.addIdea(text, image)) {
      setText("");
      setImage(null);
    }
  }

  function readImage(file: File | undefined) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setImage(reader.result);
    };
    reader.readAsDataURL(file);
  }

  return <>
    <PageHeader
      eyebrow="Idea system"
      title="Ideas that still sound like you."
      description="Capture something real, then connect your Vault with useful platform opportunities."
    />
    <ErrorBanner message={vault.error} />
    <div className="ideas-layout">
      <div>
        <Card className="capture-card">
          <div className="capture-card__title">
            <span><Plus size={18} /></span>
            <div><strong>Capture a thought</strong><small>Write it, or add the visual that sparked it.</small></div>
          </div>
          <div className="capture-composer">
            <textarea value={text} onChange={(event) => setText(event.target.value)} placeholder="A question, observation, story, or something you noticed…" />
            <button className={`visual-drop ${image ? "has-image" : ""}`} onClick={() => fileRef.current?.click()} type="button">
              {image ? <><img src={image} alt="Selected visual" /><span onClick={(event) => { event.stopPropagation(); setImage(null); }}><X size={14} /></span></> : <><ImagePlus size={21} /><strong>Add visual</strong><small>Photo or screenshot</small></>}
            </button>
          </div>
          <input ref={fileRef} hidden type="file" accept="image/*" onChange={(event) => readImage(event.target.files?.[0])} />
          {/* Disabled until there is something to analyse: clicking with an
              empty composer used to fire a request that came back 400. */}
          <div className="capture-footer">
            <span>{image ? "Visual ready for analysis" : "Text or visual—either works"}</span>
            <Button loading={vault.saving} disabled={!text.trim() && !image} onClick={addIdea}>Analyze &amp; save</Button>
          </div>
        </Card>

        <div className="section-title"><div><h2>Your Idea Vault</h2>
          <p>{vault.activeIdeas.length} waiting · {vault.inProduction.length} in production · {vault.coveredCount} made</p>
        </div></div>
        <div className="idea-list">
          {vault.activeIdeas.map((idea) => <IdeaCard key={idea.id} idea={idea} vault={vault} />)}
          {vault.activeIdeas.length === 0 && <p className="idea-empty">
            Nothing waiting. Everything you have captured is already in production or made.
          </p>}
        </div>

        {/* An idea that has become something must stop looking like one nobody
            touched. Two sections rather than one, because "being made" and
            "already published" are different answers to "can I use this?". */}
        {vault.inProduction.length > 0 && <>
          <div className="section-title"><div><h2>In production</h2>
            <p>Being made right now in the Planner.</p>
          </div></div>
          <div className="idea-list">
            {vault.inProduction.map((idea) => <IdeaCard key={idea.id} idea={idea} vault={vault} />)}
          </div>
        </>}

        {vault.realisedIdeas.length > 0 && <>
          <div className="section-title"><div><h2>Made</h2>
            <p>These became something you published. Kept so you can build on them, not repeat them.</p>
          </div></div>
          <div className="idea-list">
            {vault.realisedIdeas.map((idea) => <IdeaCard key={idea.id} idea={idea} vault={vault} />)}
          </div>
        </>}
      </div>

      <aside>
        <Card className="pulse-card">
          <TrendingUp size={22} /><span className="card-kicker">Platform Pulse</span>
          <h3>Opportunities built around your Vault</h3>
          <p>Creator Compass considers active ideas and topics you already covered to suggest relevant follow-ups without simple repetition.</p>
          <Button variant="dark" loading={vault.loadingPulse} onClick={vault.generatePulse}>{vault.pulse ? "Refresh opportunities" : "Generate opportunities"}</Button>
          {vault.pulse?.signals.map((signal) => <article className="signal" key={signal.title}>
            <span>{signal.fit}% fit</span><strong>{signal.title}</strong><small>{signal.why}</small><p>{signal.recommendation}</p>
            <div className="signal-actions">
              <button disabled={vault.savedSignals.has(signal.title) || vault.savingOpportunity} onClick={() => vault.saveSignal(signal)}>{vault.savedSignals.has(signal.title) ? <><CheckCircle2 size={14} /> Saved</> : <><Lightbulb size={14} /> Save to Vault</>}</button>
              <button disabled={vault.generating} onClick={() => vault.saveSignal(signal, true)}>Build direction <ArrowRight size={14} /></button>
            </div>
          </article>)}
          {vault.pulse?.disclaimer && <small className="pulse-disclaimer">{vault.pulse.disclaimer}</small>}
        </Card>
      </aside>
    </div>

    {vault.directions && <section className="direction-panel">
      <div className="section-title">
        <div><h2>Choose a direction</h2><p>Generated from “{vault.directionSource}” and your Vault context</p></div>
        <button className="panel-dismiss" aria-label="Dismiss directions" onClick={vault.dismissDirections}><X size={16} /></button>
      </div>
      <div className="direction-grid">{vault.directions.map((direction) => <Card key={direction.title} className="direction">
        <span>{direction.format}</span><h3>{direction.title}</h3><p>{direction.rationale}</p>
        <small className="direction-audience">For {direction.audience}</small>
        <blockquote>“{direction.hook}”</blockquote>
        {/* Wrapped in a mutation so the backend's "up to three active projects"
            409 becomes a visible message instead of a button that does nothing. */}
        <Button loading={vault.planning} onClick={() => vault.createPlan(direction)}>
          Create project <ArrowRight size={15} />
        </Button>
      </Card>)}</div>
    </section>}
  </>;
}

/**
 * One idea, and what became of it.
 *
 * The outcome chip is the whole point of the card: before it existed, an idea
 * already published looked identical to one nobody had opened, so the Vault
 * read as a pile rather than a pipeline.
 */
function IdeaCard({ idea, vault }: { idea: IdeaRecord; vault: ReturnType<typeof useIdeaVault> }) {
  const outcome = vault.outcomeOf(idea);
  const made = outcome?.status === "published" || idea.status === "covered";
  return <Card className={`idea-card ${made ? "idea-card--covered" : ""}`}>
    {idea.image && <img src={idea.image} alt="" />}
    <div className="idea-card__meta">
      <span className="card-kicker">{idea.source === "platform_pulse" ? "Saved opportunity" : idea.analysis.type}</span>
      {made && <span className="covered-label"><CheckCircle2 size={13} /> Made</span>}
    </div>
    <h3>{idea.analysis.title}</h3><p>{idea.analysis.summary}</p>
    {/* Guarded: a record saved before the analysis shape settled, or one the
        model returned thin, must not blank the whole page. */}
    <div className="tag-row">{(idea.analysis.themes ?? []).map((theme) => <span key={theme}>{theme}</span>)}</div>

    {outcome && <div className="idea-outcome">
      <i style={{ background: outcome.color }} />
      <span>{made ? "Published as" : "Being made as"} <strong>{outcome.projectTitle}</strong></span>
    </div>}

    <div className="idea-actions">
      <Button variant="secondary" loading={vault.generating} onClick={() => vault.getDirections(idea)}>
        <Sparkles size={16} /> {made ? "Build a follow-up" : "Build directions"}
      </Button>
      <Button variant="ghost" loading={vault.updatingIdea} onClick={() => vault.toggleCovered(idea)}>
        {idea.status === "covered" ? <><RotateCcw size={15} /> Reopen</> : <><CheckCircle2 size={15} /> Mark made</>}
      </Button>
    </div>
  </Card>;
}
