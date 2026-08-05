import {
  ArrowRight, CheckCircle2, ImagePlus, Lightbulb, Plus, RotateCcw,
  Sparkles, TrendingUp, X,
} from "lucide-react";
import { useRef, useState } from "react";
import { api } from "../api/client";
import { useMutation } from "../hooks/useMutation";
import { Button, Card, ErrorBanner, PageHeader } from "../components/ui";
import type {
  CreatorState, Direction, IdeaRecord, PlatformPulse, PulseSignal,
} from "../types";

interface IdeasProps {
  data: CreatorState;
  merge: (patch: Partial<CreatorState>) => void;
  onPlan: (direction: Direction) => Promise<void>;
}

export function Ideas({ data, merge, onPlan }: IdeasProps) {
  const [text, setText] = useState("");
  const [image, setImage] = useState<string | null>(null);
  const [pulse, setPulse] = useState<PlatformPulse | null>(null);
  const [directions, setDirections] = useState<Direction[] | null>(null);
  const [directionSource, setDirectionSource] = useState("");
  const [savedSignals, setSavedSignals] = useState<Set<string>>(new Set());
  const fileRef = useRef<HTMLInputElement>(null);
  const save = useMutation(api.saveIdea);
  const updateIdea = useMutation(api.updateIdea);
  const loadPulse = useMutation(api.pulse);
  const saveOpportunity = useMutation(api.saveOpportunity);
  const generate = useMutation(api.directions);

  const activeIdeas = data.ideas.filter((idea) => idea.status !== "archived");
  const coveredCount = data.ideas.filter((idea) => idea.status === "covered").length;

  async function addIdea() {
    try {
      const idea = await save.mutate({ text, media: image ? { data: image } : null });
      merge({
        ideas: [idea, ...data.ideas],
        rewards: {
          ...data.rewards,
          coins: data.rewards.coins + 5,
          coinHistory: [{ label: `Saved idea: ${idea.analysis.title}`, amount: 5, type: "idea" }, ...data.rewards.coinHistory],
        },
      });
      setText("");
      setImage(null);
    } catch { /* mutation exposes the error */ }
  }

  function readImage(file: File | undefined) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setImage(reader.result);
    };
    reader.readAsDataURL(file);
  }

  async function getDirections(idea: IdeaRecord, signal?: PulseSignal) {
    try {
      const result = await generate.mutate({ idea, signal });
      setDirections(result.directions);
      setDirectionSource(idea.analysis.title);
    } catch { /* mutation exposes the error */ }
  }

  async function toggleCovered(idea: IdeaRecord) {
    try {
      const updated = await updateIdea.mutate(
        idea.id,
        idea.status === "covered" ? "active" : "covered",
      );
      merge({ ideas: data.ideas.map((item) => item.id === idea.id ? updated : item) });
    } catch { /* mutation exposes the error */ }
  }

  async function saveSignal(signal: PulseSignal, startDirections = false) {
    try {
      const idea = await saveOpportunity.mutate(signal);
      merge({
        ideas: [idea, ...data.ideas],
        rewards: {
          ...data.rewards,
          coins: data.rewards.coins + 5,
          coinHistory: [{ label: `Saved opportunity: ${signal.title}`, amount: 5, type: "idea" }, ...data.rewards.coinHistory],
        },
      });
      setSavedSignals((current) => new Set(current).add(signal.title));
      if (startDirections) await getDirections(idea, signal);
    } catch { /* mutation exposes the error */ }
  }

  const error = save.error || updateIdea.error || loadPulse.error || saveOpportunity.error || generate.error;
  return <>
    <PageHeader
      eyebrow="Idea system"
      title="Ideas that still sound like you."
      description="Capture something real, then connect your Vault with useful platform opportunities."
    />
    <ErrorBanner message={error} />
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
          <div className="capture-footer"><span>{image ? "Visual ready for analysis" : "Text or visual—either works"}</span><Button loading={save.loading} onClick={addIdea}>Analyze & save</Button></div>
        </Card>

        <div className="section-title"><div><h2>Your Idea Vault</h2><p>{activeIdeas.length} saved · {coveredCount} covered</p></div></div>
        <div className="idea-list">
          {activeIdeas.map((idea) => <Card key={idea.id} className={`idea-card ${idea.status === "covered" ? "idea-card--covered" : ""}`}>
            {idea.image && <img src={idea.image} alt="" />}
            <div className="idea-card__meta"><span className="card-kicker">{idea.source === "platform_pulse" ? "Saved opportunity" : idea.analysis.type}</span>{idea.status === "covered" && <span className="covered-label"><CheckCircle2 size={13} /> Covered</span>}</div>
            <h3>{idea.analysis.title}</h3><p>{idea.analysis.summary}</p>
            <div className="tag-row">{idea.analysis.themes.map((theme) => <span key={theme}>{theme}</span>)}</div>
            <div className="idea-actions">
              <Button variant="secondary" loading={generate.loading} onClick={() => getDirections(idea)}><Sparkles size={16} /> Build directions</Button>
              <Button variant="ghost" loading={updateIdea.loading} onClick={() => toggleCovered(idea)}>{idea.status === "covered" ? <><RotateCcw size={15} /> Mark active</> : <><CheckCircle2 size={15} /> Mark covered</>}</Button>
            </div>
          </Card>)}
        </div>
      </div>

      <aside>
        <Card className="pulse-card">
          <TrendingUp size={22} /><span className="card-kicker">Platform Pulse</span>
          <h3>Opportunities built around your Vault</h3>
          <p>Creator Compass considers active ideas and topics you already covered to suggest relevant follow-ups without simple repetition.</p>
          <Button variant="dark" loading={loadPulse.loading} onClick={async () => { try { setPulse(await loadPulse.mutate()); } catch { /* surfaced above */ } }}>{pulse ? "Refresh opportunities" : "Generate opportunities"}</Button>
          {pulse?.signals.map((signal) => <article className="signal" key={signal.title}>
            <span>{signal.fit}% fit</span><strong>{signal.title}</strong><small>{signal.why}</small><p>{signal.recommendation}</p>
            <div className="signal-actions">
              <button disabled={savedSignals.has(signal.title) || saveOpportunity.loading} onClick={() => saveSignal(signal)}>{savedSignals.has(signal.title) ? <><CheckCircle2 size={14} /> Saved</> : <><Lightbulb size={14} /> Save to Vault</>}</button>
              <button disabled={generate.loading} onClick={() => saveSignal(signal, true)}>Build direction <ArrowRight size={14} /></button>
            </div>
          </article>)}
          {pulse?.disclaimer && <small className="pulse-disclaimer">{pulse.disclaimer}</small>}
        </Card>
      </aside>
    </div>

    {directions && <section className="direction-panel">
      <div className="section-title"><div><h2>Choose a direction</h2><p>Generated from “{directionSource}” and your Vault context</p></div></div>
      <div className="direction-grid">{directions.map((direction) => <Card key={direction.title} className="direction"><span>{direction.format}</span><h3>{direction.title}</h3><p>{direction.rationale}</p><blockquote>“{direction.hook}”</blockquote><Button onClick={() => onPlan(direction)}>Create project <ArrowRight size={15} /></Button></Card>)}</div>
    </section>}
  </>;
}
