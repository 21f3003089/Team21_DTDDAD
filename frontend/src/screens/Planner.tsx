import { Archive, Check, ChevronDown, Clock3, FolderKanban, Mic, Pause, RotateCcw, Sparkles } from "lucide-react";
import { useState } from "react";
import { api } from "../api/client";
import { useMutation } from "../hooks/useMutation";
import { Button, Card, ErrorBanner, PageHeader } from "../components/ui";
import type { CreatorState, Project, ProjectStatus, View } from "../types";

interface PlannerProps {
  projects: Project[];
  focusProjectId: string | null;
  onStateChange: (patch: Partial<CreatorState>) => void;
  setView: (view: View) => void;
}

export function Planner({ projects, focusProjectId, onStateChange, setView }: PlannerProps) {
  const activeProjects = projects.filter((item) => item.status !== "archived");
  const [selectedId, setSelectedId] = useState<string | undefined>(focusProjectId || activeProjects[0]?.id);
  const project = projects.find((item) => item.id === selectedId) || activeProjects[0];
  const updateTask = useMutation(api.updateTask);
  const updateProject = useMutation(api.updateProject);
  if (!project) return <EmptyPlanner />;
  const done = project.tasks.filter((task) => task.done).length;

  async function toggleTask(task: Project["tasks"][number]) {
    try {
      const result = await updateTask.mutate(project.id, task.id, !task.done);
      onStateChange({ projects: projects.map((item) => item.id === project.id ? result.project : item), rewards: result.rewards });
    } catch {}
  }

  async function changeProject(patch: {status?: ProjectStatus; focused?: boolean}) {
    try {
      const result = await updateProject.mutate(project.id, patch);
      onStateChange({ projects: projects.map((item) => item.id === project.id ? result.project : item), focusProjectId: result.focusProjectId });
      if (patch.status && patch.status !== "active") setSelectedId(projects.find((item) => item.id !== project.id && item.status !== "archived")?.id);
    } catch {}
  }

  return <>
    <PageHeader eyebrow="Flexible content planner" title={project.title} description={`${project.totalMinutes} minutes total · built around your available days`} action={<div className="project-tools"><label><FolderKanban size={16} /><select value={project.id} onChange={(event) => setSelectedId(event.target.value)}>{activeProjects.map((item) => <option value={item.id} key={item.id}>{item.id === focusProjectId ? "★ " : ""}{item.title}</option>)}</select><ChevronDown size={14} /></label>{project.id !== focusProjectId && <Button variant="secondary" loading={updateProject.loading} onClick={() => changeProject({ focused: true })}>Make current focus</Button>}</div>} />
    <ErrorBanner message={updateTask.error || updateProject.error} />
    <div className="project-meta-bar"><span>{activeProjects.filter((item) => (item.status || "active") === "active").length} of 3 active projects</span><div><button onClick={() => changeProject({ status: "paused" })}><Pause size={14} /> Pause</button><button onClick={() => changeProject({ status: "archived" })}><Archive size={14} /> Archive</button></div></div>
    <div className="planner-layout"><div><Card className="project-progress"><div><span>Project progress</span><strong>{done}/{project.tasks.length} blocks</strong></div><div><i style={{ width: `${done / project.tasks.length * 100}%` }} /></div></Card><div className="task-list planner-tasks">{project.tasks.map((task, index) => <button key={task.id} onClick={() => toggleTask(task)} disabled={updateTask.loading}><span className={task.done ? "complete" : ""}>{task.done ? <Check /> : index + 1}</span><div><strong className={task.done ? "struck" : ""}>{task.title}</strong><small>{task.day} · {task.type}</small></div><em><Clock3 size={14} /> {task.minutes}m</em></button>)}</div></div>
      <aside className="coach-stack"><Card><span className="card-kicker">Confidence Coach</span><h3>Practice the opening privately</h3><p>Rehearse in a separate private space, then return here when you are ready to record.</p><Button variant="secondary" onClick={() => setView("practice")}><Mic size={17} /> Open private practice</Button></Card><Card><span className="card-kicker">Recovery Mode</span><h3>Need a lighter restart?</h3><p>Reduce scope without treating a changed plan as failure.</p><Button variant="ghost" onClick={() => setView("recovery")}><RotateCcw size={16} /> Make this plan lighter</Button></Card></aside>
    </div>
    <Card className="planner-next-step"><div><span className="card-kicker">Next clear action</span><h2>Check the finished draft before publishing.</h2><p>Pre-Publish Check is a separate review step so feedback is clear and easy to act on.</p></div><Button onClick={() => setView("prepublish")}><Sparkles size={17} /> Open pre-publish check</Button></Card>
  </>;
}

function EmptyPlanner() { return <div className="empty-state"><Sparkles size={32} /><h1>No active project yet</h1><p>Choose an idea and content direction to create a production plan.</p></div>; }
