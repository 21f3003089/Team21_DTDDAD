import { Archive, Check, ChevronDown, Clock3, FolderKanban, Mic, Pause, RotateCcw, WandSparkles } from "lucide-react";
import { useState } from "react";
import { api } from "../api/client";
import { useMutation } from "../hooks/useMutation";
import { useRecorder } from "../hooks/useRecorder";
import { Button, Card, ErrorBanner, PageHeader } from "../components/ui";
import type { CreatorState, PracticeFeedback, PrePublishResult, Project, ProjectStatus } from "../types";

interface PlannerProps {
  projects: Project[];
  focusProjectId: string | null;
  onStateChange: (patch: Partial<CreatorState>) => void;
  onPublished: () => void;
}
export function Planner({ projects, focusProjectId, onStateChange, onPublished }: PlannerProps) {
  const activeProjects = projects.filter((item) => item.status !== "archived");
  const [selectedId, setSelectedId] = useState<string | undefined>(focusProjectId || activeProjects[0]?.id);
  const project = projects.find((item) => item.id === selectedId) || activeProjects[0];
  const [feedback, setFeedback] = useState<PracticeFeedback | null>(null);
  const [draft, setDraft] = useState("");
  const [check, setCheck] = useState<PrePublishResult | null>(null);
  const practice = useMutation(api.practice);
  const review = useMutation(api.prepublish);
  const publish = useMutation(api.publish);
  const updateTask = useMutation(api.updateTask);
  const updateProject = useMutation(api.updateProject);
  const recorder = useRecorder(async (data) => { try { setFeedback((await practice.mutate(data)).feedback); } catch {} });
  if (!project) return <EmptyPlanner />;
  const done = project.tasks.filter((task) => task.done).length;

  async function toggleTask(task: Project["tasks"][number]) {
    try {
      const result = await updateTask.mutate(project.id, task.id, !task.done);
      onStateChange({
        projects: projects.map((item) => item.id === project.id ? result.project : item),
        rewards: result.rewards,
      });
    } catch {}
  }

  async function changeProject(patch: {status?: ProjectStatus; focused?: boolean}) {
    try {
      const result = await updateProject.mutate(project.id, patch);
      onStateChange({
        projects: projects.map((item) => item.id === project.id ? result.project : item),
        focusProjectId: result.focusProjectId,
      });
      if (patch.status && patch.status !== "active") {
        setSelectedId(projects.find((item) => item.id !== project.id && item.status !== "archived")?.id);
      }
    } catch {}
  }

  return <>
    <PageHeader eyebrow="Flexible planner" title={project.title} description={`${project.totalMinutes} minutes total · built around your available days`} action={<div className="project-tools">
      <label><FolderKanban size={16} /><select value={project.id} onChange={(event) => setSelectedId(event.target.value)}>{activeProjects.map((item) => <option value={item.id} key={item.id}>{item.id === focusProjectId ? "★ " : ""}{item.title}</option>)}</select><ChevronDown size={14} /></label>
      {project.id !== focusProjectId && <Button variant="secondary" loading={updateProject.loading} onClick={() => changeProject({ focused: true })}>Make current focus</Button>}
    </div>} />
    <ErrorBanner message={practice.error || review.error || publish.error || updateTask.error || updateProject.error} />
    <div className="project-meta-bar"><span>{activeProjects.filter((item) => (item.status || "active") === "active").length} of 3 active projects</span><div><button onClick={() => changeProject({ status: "paused" })}><Pause size={14} /> Pause</button><button onClick={() => changeProject({ status: "archived" })}><Archive size={14} /> Archive</button></div></div>
    <div className="planner-layout">
      <div>
        <Card className="project-progress"><div><span>Project progress</span><strong>{done}/{project.tasks.length} blocks</strong></div><div><i style={{ width: `${done / project.tasks.length * 100}%` }} /></div></Card>
        <div className="task-list planner-tasks">{project.tasks.map((task, index) => <button key={task.id} onClick={() => toggleTask(task)} disabled={updateTask.loading}><span className={task.done ? "complete" : ""}>{task.done ? <Check /> : index + 1}</span><div><strong className={task.done ? "struck" : ""}>{task.title}</strong><small>{task.day} · {task.type}</small></div><em><Clock3 size={14} /> {task.minutes}m</em></button>)}</div>
      </div>
      <aside className="coach-stack">
        <Card><span className="card-kicker">Confidence Coach</span><h3>Practice the opening privately</h3><p>Record once. You'll get specific feedback on clarity, pace, and delivery.</p><Button variant={recorder.recording ? "danger" : "secondary"} loading={practice.loading} onClick={recorder.toggle}><Mic size={17} /> {recorder.recording ? "Finish recording" : "Start private practice"}</Button>
          {feedback && <div className="feedback"><strong>{feedback.score}/100</strong>{feedback.strengths?.map((item) => <p key={item}>✓ {item}</p>)}{feedback.improvements?.map((item) => <p key={item}>→ {item}</p>)}</div>}
        </Card>
        <Card><span className="card-kicker">Recovery Mode</span><h3>Need a lighter restart?</h3><p>Reduce scope without treating a changed plan as failure.</p><Button variant="ghost"><RotateCcw size={16} /> Make this plan lighter</Button></Card>
      </aside>
    </div>
    <Card className="prepublish"><div><span className="card-kicker">Pre-Publish Check</span><h2>Review before you share</h2><p>Paste your full draft, script, carousel copy, or caption.</p></div><textarea value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Paste your complete draft here…" /><Button loading={review.loading} onClick={async () => { try { setCheck(await review.mutate(draft, project.direction)); } catch {} }}><WandSparkles size={17} /> Review my draft</Button>
      {check && <div className="check-result"><div className="score">{check.score}</div><div><h3>{check.ready ? "Ready when you are." : "A few changes will make this clearer."}</h3>{Object.entries(check.checks).map(([key, value]) => <p key={key}><strong>{key}</strong> · {value.feedback}</p>)}{check.suggestedRevision && <blockquote>{check.suggestedRevision}</blockquote>}<Button loading={publish.loading} disabled={!check.ready} onClick={async () => { try { await publish.mutate(project.id); onPublished(); } catch {} }}>Mark as published</Button></div></div>}
    </Card>
  </>;
}
function EmptyPlanner() { return <div className="empty-state"><WandSparkles size={32} /><h1>No active project yet</h1><p>Choose an idea and content direction to create a production plan.</p></div>; }
