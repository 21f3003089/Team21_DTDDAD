import { CheckCircle2, ImagePlus, Plus, RotateCcw, Sparkles, X } from "lucide-react";
import { useRef, useState } from "react";
import { api } from "../api/client";
import { useMutation } from "../hooks/useMutation";
import { Button, Card, ErrorBanner, PageHeader } from "../components/ui";
import type { CreatorState, Direction, IdeaRecord, PulseSignal } from "../types";

interface IdeasProps {
  data: CreatorState;
  merge: (patch: Partial<CreatorState>) => void;
  onPlan: (direction: Direction) => Promise<void>;
  onOpenPulse: () => void;
  onBuildDirections: (idea: IdeaRecord, signal?: PulseSignal) => void;
}

export function Ideas({ data, merge, onPlan, onOpenPulse, onBuildDirections }: IdeasProps) {
  const [text, setText] = useState("");
  const [image, setImage] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const save = useMutation(api.saveIdea);
  const updateIdea = useMutation(api.updateIdea);
  const activeIdeas = data.ideas.filter((idea) => idea.status !== "archived");
  const coveredCount = data.ideas.filter((idea) => idea.status === "covered").length;

  async function addIdea() {
    try {
      const idea = await save.mutate({ text, media: image ? { data: image } : null });
      merge({ ideas: [idea, ...data.ideas], rewards: { ...data.rewards, coins: data.rewards.coins + 5, coinHistory: [{ label: `Saved idea: ${idea.analysis.title}`, amount: 5, type: "idea" }, ...data.rewards.coinHistory] } });
      setText(""); setImage(null);
    } catch {}
  }

  function readImage(file: File | undefined) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => { if (typeof reader.result === "string") setImage(reader.result); };
    reader.readAsDataURL(file);
  }

  async function toggleCovered(idea: IdeaRecord) {
    try {
      const updated = await updateIdea.mutate(idea.id, idea.status === "covered" ? "active" : "covered");
      merge({ ideas: data.ideas.map((item) => item.id === idea.id ? updated : item) });
    } catch {}
  }

  return <>
    <PageHeader eyebrow="Idea Vault" title="Ideas that still sound like you." description="Capture something real first. Platform context and content direction each have their own focused step." />
    <ErrorBanner message={save.error || updateIdea.error} />
    <div className="ideas-layout"><div>
      <Card className="capture-card"><div className="capture-card__title"><span><Plus size={18} /></span><div><strong>Capture a thought</strong><small>Write it, or add the visual that sparked it.</small></div></div>
        <div className="capture-composer"><textarea value={text} onChange={(event) => setText(event.target.value)} placeholder="A question, observation, story, or something you noticed..." />
          <button className={`visual-drop ${image ? "has-image" : ""}`} onClick={() => fileRef.current?.click()} type="button">{image ? <><img src={image} alt="Selected visual" /><span onClick={(event) => { event.stopPropagation(); setImage(null); }}><X size={14} /></span></> : <><ImagePlus size={21} /><strong>Add visual</strong><small>Photo or screenshot</small></>}</button></div>
        <input ref={fileRef} hidden type="file" accept="image/*" onChange={(event) => readImage(event.target.files?.[0])} />
        <div className="capture-footer"><span>{image ? "Visual ready for analysis" : "Text or visual - either works"}</span><Button loading={save.loading} disabled={!text.trim() && !image} onClick={addIdea}>Analyze & save</Button></div>
      </Card>
      <div className="section-title"><div><h2>Your Idea Vault</h2><p>{activeIdeas.length} saved · {coveredCount} covered</p></div></div>
      <div className="idea-list">{activeIdeas.map((idea) => <Card key={idea.id} className={`idea-card ${idea.status === "covered" ? "idea-card--covered" : ""}`}>
        {idea.image && <img src={idea.image} alt="" />}<div className="idea-card__meta"><span className="card-kicker">{idea.source === "platform_pulse" ? "Saved opportunity" : idea.analysis.type}</span>{idea.status === "covered" && <span className="covered-label"><CheckCircle2 size={13} /> Covered</span>}</div>
        <h3>{idea.analysis.title}</h3><p>{idea.analysis.summary}</p><div className="tag-row">{idea.analysis.themes.map((theme) => <span key={theme}>{theme}</span>)}</div>
        <div className="idea-actions"><Button variant="secondary" onClick={() => onBuildDirections(idea)}><Sparkles size={16} /> Build direction</Button><Button variant="ghost" loading={updateIdea.loading} onClick={() => toggleCovered(idea)}>{idea.status === "covered" ? <><RotateCcw size={15} /> Mark active</> : <><CheckCircle2 size={15} /> Mark covered</>}</Button></div>
      </Card>)}</div>
    </div><aside><Card className="pulse-card"><span className="card-kicker">Platform Pulse</span><h3>Find timely context without becoming generic.</h3><p>Explore relevant opportunities in a dedicated screen, then bring useful signals back to your Vault.</p><Button variant="dark" onClick={onOpenPulse}>Open Platform Pulse</Button></Card></aside></div>
  </>;
}
