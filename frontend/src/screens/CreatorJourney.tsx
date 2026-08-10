import { ArrowLeft, ArrowRight, Check, Mic, RotateCcw, Sparkles } from "lucide-react";
import { useState } from "react";
import { api } from "../api/client";
import { useMutation } from "../hooks/useMutation";
import { useRecorder } from "../hooks/useRecorder";
import { Button, Card, ErrorBanner, PageHeader } from "../components/ui";
import type { CreatorState, PracticeFeedback, PrePublishResult, Project, View } from "../types";
import "../creator-journey.css";

export function PrivatePractice({ project, setView }: { project: Project | undefined; setView: (view: View) => void }) {
  const [feedback, setFeedback] = useState<PracticeFeedback | null>(null);
  const practice = useMutation(api.practice);
  const recorder = useRecorder(async (data) => { try { setFeedback((await practice.mutate(data)).feedback); } catch {} });
  if (!project) return <MissingProject setView={setView} />;
  return <div className="journey-page"><PageHeader eyebrow="Private practice" title="Try the opening once." description="This is rehearsal - not a performance. Your attempt stays private." action={<BackButton setView={setView} />} />
    <div className="journey-grid"><Card className="practice-stage"><span className="card-kicker">{recorder.recording ? "Recording privately" : "Practice preview"}</span><div className={`practice-orb ${recorder.recording ? "recording" : ""}`}><Mic size={42} /></div><h2>{recorder.recording ? "Say the first few lines out loud." : "Practice the opening hook."}</h2><p>Use the hook from <strong>{project.title}</strong>. No one else will see the attempt.</p><Button variant={recorder.recording ? "danger" : "primary"} loading={practice.loading} onClick={recorder.toggle}><Mic size={17} /> {recorder.recording ? "Finish recording" : "Start private practice"}</Button></Card>
      <Card className="journey-side"><span className="card-kicker">One focus</span><h3>Keep the first sentence simple.</h3><p>Speak to one person, use shorter phrases, and pause after the hook.</p><Button variant="ghost" onClick={() => setView("planner")}>Back to project</Button></Card></div>
    {feedback && <Card className="practice-feedback"><span className="card-kicker">Private feedback</span><h2>You sounded clear and useful.</h2><div className="score">{feedback.score}</div><div className="feedback-columns"><div><strong>Strengths</strong>{feedback.strengths.map((item) => <p key={item}><Check size={14} /> {item}</p>)}</div><div><strong>Next take</strong>{feedback.improvements.map((item) => <p key={item}>→ {item}</p>)}</div></div><Button onClick={() => setView("prepublish")}>Use this take <ArrowRight size={16} /></Button></Card>}
    <ErrorBanner message={practice.error} onClose={practice.clearError} />
  </div>;
}

export function PrePublish({ project, setView, onPublished }: { project: Project | undefined; setView: (view: View) => void; onPublished: (rewards: CreatorState["rewards"]) => void }) {
  const [draft, setDraft] = useState(""); const [check, setCheck] = useState<PrePublishResult | null>(null);
  const review = useMutation(api.prepublish); const publish = useMutation(api.publish);
  if (!project) return <MissingProject setView={setView} />;
  return <div className="journey-page"><PageHeader eyebrow="Pre-publish check" title={check?.ready ? "Ready when you are." : "One clear check before you share."} description="Review the hook, clarity, audience fit, and caption before publishing." action={<BackButton setView={setView} />} />
    <Card className="prepublish-screen"><div><span className="card-kicker">Draft review - {project.direction.format}</span><h2>{project.title}</h2><p>Paste the finished script, carousel copy, or caption.</p></div><textarea value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Paste your complete draft here…" /><Button loading={review.loading} disabled={!draft.trim()} onClick={async () => { try { setCheck(await review.mutate(draft, project.direction)); } catch {} }}><Sparkles size={17} /> Run pre-publish check</Button></Card>
    {check && <Card className="review-result"><div className="score">{check.score}</div><div><h2>{check.ready ? "Ready to publish" : "Needs one revision"}</h2><div className="review-list">{Object.entries(check.checks).map(([key, value]) => <p key={key}><Check size={14} /><strong>{key}</strong><span>{value.feedback}</span></p>)}</div>{!check.ready && <blockquote>{check.suggestedRevision}</blockquote>}<div className="journey-actions">{!check.ready && <Button variant="secondary" onClick={() => setDraft(check.suggestedRevision)}>Apply suggested revision</Button>}<Button loading={publish.loading} disabled={!check.ready} onClick={async () => { try { const result = await publish.mutate(project.id); onPublished(result.rewards); setView("published"); } catch {} }}>Mark as published <ArrowRight size={16} /></Button></div></div></Card>}
    <ErrorBanner message={review.error || publish.error} onClose={() => { review.clearError(); publish.clearError(); }} />
  </div>;
}

export function RecoveryMode({ project, setView }: { project: Project | undefined; setView: (view: View) => void }) {
  if (!project) return <MissingProject setView={setView} />;
  return <div className="journey-page"><PageHeader eyebrow="Recovery mode" title="Let's make the restart lighter." description="A changed plan is not a failed plan. Protect the rhythm and choose a realistic comeback." action={<BackButton setView={setView} />} />
    <div className="journey-grid"><Card className="recovery-card"><span className="card-kicker">Suggested comeback</span><h2>Keep the core insight, reduce the scope.</h2><p>Finish a smaller version of <strong>{project.title}</strong> rather than abandoning the project.</p><div className="recovery-blocks">{project.tasks.slice(0, 3).map((task, index) => <div key={task.id}><span>{index + 1}</span><strong>{task.title}</strong><small>Make it lighter - {Math.max(10, Math.round(task.minutes / 2))} min</small></div>)}</div><Button onClick={() => setView("planner")}><RotateCcw size={16} /> Use lighter plan</Button></Card><Card className="journey-side"><span className="card-kicker">Your rhythm remains</span><h3>Recovery keeps progress visible.</h3><p>The plan adapts when life changes. It does not erase your completed work.</p></Card></div>
  </div>;
}

export function Published({ setView }: { setView: (view: View) => void }) {
  return <div className="journey-page published-page"><Card><span className="published-confetti">🎉</span><span className="card-kicker">Action completed</span><h1>You published.</h1><p>Your useful creator work is live. This is the repeatable process you completed.</p><div className="published-stats"><strong>+40<small>coins</small></strong><strong>1<small>publish</small></strong><strong>✓<small>completed</small></strong></div><Button onClick={() => setView("progress")}>See my progress <ArrowRight size={16} /></Button><Button variant="ghost" onClick={() => setView("home")}>Return home</Button></Card></div>;
}

function BackButton({ setView }: { setView: (view: View) => void }) { return <Button variant="ghost" onClick={() => setView("planner")}><ArrowLeft size={16} /> Back to project</Button>; }
function MissingProject({ setView }: { setView: (view: View) => void }) { return <div className="empty-state"><Sparkles size={32} /><h1>No production plan selected</h1><p>Create a plan from an Idea before entering this part of the journey.</p><Button onClick={() => setView("ideas")}>Go to Ideas</Button></div>; }
