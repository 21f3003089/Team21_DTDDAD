import { ArrowLeft, ArrowRight, CheckCircle2, Clock3, Lightbulb, Sparkles, TrendingUp } from "lucide-react";
import { useState } from "react";
import { api } from "../api/client";
import { useMutation } from "../hooks/useMutation";
import { Button, Card, ErrorBanner, PageHeader } from "../components/ui";
import type { CreatorState, Direction, IdeaRecord, PlatformPulse, Project, PulseSignal, View } from "../types";
import "../creator-journey.css";

export function PlatformPulseScreen({ data, merge, onBuildDirections, setView }: {data: CreatorState; merge: (patch: Partial<CreatorState>) => void; onBuildDirections: (idea: IdeaRecord, signal?: PulseSignal) => void; setView: (view: View) => void}) {
  const [pulse, setPulse] = useState<PlatformPulse | null>(null);
  const [saved, setSaved] = useState<Set<string>>(new Set());
  const load = useMutation(api.pulse); const save = useMutation(api.saveOpportunity);
  async function saveSignal(signal: PulseSignal, build = false) { try { const idea = await save.mutate(signal); merge({ ideas: [idea, ...data.ideas], rewards: { ...data.rewards, coins: data.rewards.coins + 5, coinHistory: [{ label: `Saved opportunity: ${signal.title}`, amount: 5, type: "idea" }, ...data.rewards.coinHistory] } }); setSaved((items) => new Set(items).add(signal.title)); if (build) onBuildDirections(idea, signal); } catch {} }
  return <div className="journey-page"><PageHeader eyebrow="Platform Pulse" title="Timely, without becoming generic." description="Relevant opportunities are filtered through your Vault and current creator direction." action={<Back setView={setView} to="ideas" label="Back to Ideas" />} />
    <Card className="pulse-card"><TrendingUp size={24} /><h2>What is relevant this week?</h2><p>Use the signal only when it strengthens an idea that already sounds like you.</p><Button variant="dark" loading={load.loading} onClick={async () => { try { setPulse(await load.mutate()); } catch {} }}>{pulse ? "Refresh opportunities" : "Find opportunities"}</Button>
      {pulse?.signals.map((signal) => <article className="signal" key={signal.title}><span>{signal.fit}% fit</span><strong>{signal.title}</strong><small>{signal.why}</small><p>{signal.recommendation}</p><div className="signal-actions"><button disabled={saved.has(signal.title) || save.loading} onClick={() => saveSignal(signal)}>{saved.has(signal.title) ? <><CheckCircle2 size={14} /> Saved</> : <><Lightbulb size={14} /> Save to Vault</>}</button><button disabled={save.loading} onClick={() => saveSignal(signal, true)}>Build direction <ArrowRight size={14} /></button></div></article>)}
      {pulse?.disclaimer && <small className="pulse-disclaimer">{pulse.disclaimer}</small>}</Card><ErrorBanner message={load.error || save.error} />
  </div>;
}

export function ContentDirection({ source, onPlan, setView }: {source: {idea: IdeaRecord; signal?: PulseSignal} | null; onPlan: (direction: Direction) => Promise<void>; setView: (view: View) => void}) {
  const generate = useMutation(api.directions); const [directions, setDirections] = useState<Direction[] | null>(null);
  if (!source) return <MissingSource setView={setView} />;
  return <div className="journey-page"><PageHeader eyebrow="Content direction" title="Shape one idea around a timely need." description={`Build a useful direction from “${source.idea.analysis.title}” without losing your point of view.`} action={<Back setView={setView} to="ideas" label="Back to Ideas" />} />
    {!directions ? <Card className="recovery-card"><span className="card-kicker">Your source idea</span><h2>{source.idea.analysis.title}</h2><p>{source.idea.analysis.summary}</p><Button loading={generate.loading} onClick={async () => { try { setDirections((await generate.mutate(source)).directions); } catch {} }}><Sparkles size={17} /> Generate directions</Button></Card> : <section className="direction-panel"><div className="section-title"><div><h2>Choose a direction</h2><p>Each option keeps the original insight clear and useful.</p></div></div><div className="direction-grid">{directions.map((direction) => <Card key={direction.title} className="direction"><span>{direction.format}</span><h3>{direction.title}</h3><p>{direction.rationale}</p><blockquote>“{direction.hook}”</blockquote><Button loading={generate.loading} onClick={() => onPlan(direction)}>Create project <ArrowRight size={15} /></Button></Card>)}</div></section>}<ErrorBanner message={generate.error} />
  </div>;
}

export function Reschedule({ project, onProjectChange, setView }: {project: Project | undefined; onProjectChange: (project: Project) => void; setView: (view: View) => void}) {
  const task = project?.tasks.find((item) => !item.done) || project?.tasks[0];
  const [day, setDay] = useState(task?.day || "Saturday"); const [minutes, setMinutes] = useState(task ? Math.max(5, Math.ceil(task.minutes / 2 / 5) * 5) : 15);
  const save = useMutation(api.rescheduleTask);
  if (!project || !task) return <MissingSource setView={setView} />;
  return <div className="journey-page"><PageHeader eyebrow="Edit schedule" title="Move a block, not the goal." description="Choose a more realistic time and size. The lighter plan will be saved to your project." action={<Back setView={setView} to="planner" label="Back to project" />} />
    <Card className="recovery-card"><span className="card-kicker">Selected block</span><h2>{task.title}</h2><p>Currently {task.day} · {task.minutes} minutes</p><div className="schedule-form"><label>Move to<select value={day} onChange={(event) => setDay(event.target.value)}>{["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].map((item) => <option key={item}>{item}</option>)}</select></label><label>Task size<select value={minutes} onChange={(event) => setMinutes(Number(event.target.value))}>{[5, 10, 15, 20, 30, 45, 60].map((item) => <option key={item} value={item}>{item} minutes</option>)}</select></label></div><Button loading={save.loading} onClick={async () => { try { onProjectChange((await save.mutate(project.id, task.id, { day, minutes })).project); setView("lighterplan"); } catch {} }}><Clock3 size={16} /> Save lighter plan</Button></Card><ErrorBanner message={save.error} />
  </div>;
}

export function LighterPlan({ project, setView }: {project: Project | undefined; setView: (view: View) => void}) {
  if (!project) return <MissingSource setView={setView} />;
  return <div className="journey-page"><PageHeader eyebrow="Lighter production plan" title="Your plan now fits real life." description="The goal stays intact; you have simply made the next block more achievable." action={<Back setView={setView} to="planner" label="Back to project" />} /><Card className="recovery-card"><div className="recovery-blocks">{project.tasks.map((task, index) => <div key={task.id}><span>{index + 1}</span><strong>{task.title}</strong><small>{task.day} · {task.minutes} minutes</small></div>)}</div><Button onClick={() => setView("planner")}>Continue with this plan <ArrowRight size={16} /></Button></Card></div>;
}

function Back({ setView, to, label }: {setView: (view: View) => void; to: View; label: string}) { return <Button variant="ghost" onClick={() => setView(to)}><ArrowLeft size={16} /> {label}</Button>; }
function MissingSource({ setView }: {setView: (view: View) => void}) { return <div className="empty-state"><Sparkles size={32} /><h1>Choose an idea first</h1><p>This step starts from a saved idea or active project.</p><Button onClick={() => setView("ideas")}>Go to Ideas</Button></div>; }
