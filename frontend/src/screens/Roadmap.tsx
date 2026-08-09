import { Check, ChevronDown, Clock3, LockKeyhole, MessageCircle, Paperclip, Pencil, Send, X } from "lucide-react";
import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { Button, Card, ErrorBanner, PageHeader } from "../components/ui";
import type { Profile, Roadmap as RoadmapType, RoadmapTask, TaskChatMessage } from "../types";
import { api } from "../api/client";
import { useMutation } from "../hooks/useMutation";
import "../task-workspace.css";

export function Roadmap({ roadmap, profile, onRoadmapChange }: {roadmap: RoadmapType | null; profile?: Profile | null; onRoadmapChange: (roadmap: RoadmapType) => void}) {
  const weeks = roadmap?.weeks || [];
  const [openWeek, setOpenWeek] = useState(weeks[0]?.week ?? 1);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const update = useMutation(({ id, completed }: {id: string; completed: boolean}) => api.updateRoadmapTask(id, completed));
  const selectedTask = weeks.flatMap((week) => week.tasks).find((task) => task.id === selectedTaskId) || null;

  async function toggle(id: string, completed: boolean) {
    try { onRoadmapChange(await update.mutate({ id, completed })); } catch {}
  }

  return <>
    <PageHeader eyebrow="Your creator roadmap" title={roadmap?.title || "Your path is being shaped"} description={roadmap?.summary} />
    {profile && <div className="personalization-bar"><span>Personalized for</span><strong>{profile.level}</strong><strong>{profile.niche}</strong><strong>{profile.platform}</strong><strong>{profile.time}</strong><strong>{profile.days.join(", ")}</strong></div>}
    <ErrorBanner message={update.error} onClose={update.clearError} />
    <div className="roadmap-list">{weeks.map((week) => {
      const expanded = openWeek === week.week;
      const complete = week.tasks.every((task) => !task.required || task.status === "completed");
      return <Card key={week.id} className={`roadmap-week ${week.unlocked ? "active" : "locked"} ${expanded ? "expanded" : ""}`}>
        <button className="roadmap-week__header" disabled={!week.unlocked} onClick={() => setOpenWeek(expanded ? 0 : week.week)} aria-expanded={expanded}>
          <div className="week-number">{complete ? <Check size={18} /> : week.unlocked ? week.week : <LockKeyhole size={17} />}</div>
          <div><span>Week {week.week}</span><h2>{week.title}</h2><p>{week.outcome}</p></div>
          <div className="week-summary"><small><Clock3 size={13} /> {week.tasks.reduce((sum, task) => sum + task.estimatedMinutes, 0)} min</small><small>{week.tasks.filter((task) => task.status === "completed").length}/{week.tasks.length} actions</small>{week.unlocked ? <ChevronDown size={18} /> : <small>Finish Week {week.week - 1} to unlock</small>}</div>
        </button>
        {expanded && <div className="week-actions">{week.tasks.map((task) => {
          const checked = task.status === "completed";
          return <div key={task.id} className={`roadmap-task ${task.status}`}>
            <label className="roadmap-task__check">
              <input type="checkbox" checked={checked} disabled={task.status === "locked" || update.loading} onChange={() => toggle(task.id, !checked)} />
              <span className="roadmap-check">{checked && <Check size={14} />}</span>
            </label>
            <div className="roadmap-task__content"><strong>{task.title}</strong><small>{task.description}</small><em>{task.estimatedMinutes} min · {task.completionMode === "product_event" ? "Will be verified from app activity" : "Mark when done"}</em></div>
            <div className="roadmap-task__tools"><button type="button" onClick={() => setSelectedTaskId(task.id)}><MessageCircle size={14} /> Ask AI</button><button type="button" onClick={() => setSelectedTaskId(task.id)}><Pencil size={13} /> Edit</button></div>
          </div>;
        })}</div>}
      </Card>;
    })}</div>
    {selectedTask && <TaskWorkspace task={selectedTask} onClose={() => setSelectedTaskId(null)} onRoadmapChange={onRoadmapChange} />}
  </>;
}

function TaskWorkspace({ task, onClose, onRoadmapChange }: { task: RoadmapTask; onClose: () => void; onRoadmapChange: (roadmap: RoadmapType) => void }) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description);
  const [minutes, setMinutes] = useState(String(task.estimatedMinutes));
  const [messages, setMessages] = useState<TaskChatMessage[]>([]);
  const [message, setMessage] = useState("");
  const [attachment, setAttachment] = useState<{ data: string; name: string } | null>(null);
  const history = useMutation(() => api.taskChatHistory(task.id));
  const save = useMutation(() => api.editRoadmapTask(task.id, { title, description, estimatedMinutes: Number(minutes) }));
  const send = useMutation(() => api.sendTaskChat(task.id, { text: message, attachment: attachment ? { data: attachment.data } : null, attachmentName: attachment?.name }));

  useEffect(() => {
    setTitle(task.title); setDescription(task.description); setMinutes(String(task.estimatedMinutes)); setEditing(false);
    history.mutate().then((result) => setMessages(result.messages)).catch(() => {});
  }, [task.id]);

  async function submitEdit(event: FormEvent) {
    event.preventDefault();
    try { onRoadmapChange(await save.mutate()); setEditing(false); } catch {}
  }

  async function chooseAttachment(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 12_000_000) { alert("Please attach a file smaller than 12 MB."); return; }
    const data = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = reject; reader.readAsDataURL(file); });
    setAttachment({ data, name: file.name });
    event.target.value = "";
  }

  async function submitChat(event: FormEvent) {
    event.preventDefault();
    if (!message.trim() && !attachment) return;
    const optimistic: TaskChatMessage = { id: Date.now(), role: "user", text: message.trim(), attachmentName: attachment?.name, createdAt: new Date().toISOString() };
    setMessages((current) => [...current, optimistic]);
    const previousMessage = message; setMessage(""); setAttachment(null);
    try { const result = await send.mutate(); setMessages((current) => [...current.filter((item) => item.id !== optimistic.id), { ...optimistic, text: previousMessage.trim() }, result.message]); }
    catch { setMessages((current) => current.filter((item) => item.id !== optimistic.id)); setMessage(previousMessage); }
  }

  return <div className="task-workspace-backdrop" role="dialog" aria-modal="true" aria-label={`Task workspace for ${task.title}`}>
    <section className="task-workspace">
      <header><div><span>Task workspace</span><h2>{task.title}</h2></div><button type="button" className="icon-button" onClick={onClose} aria-label="Close task workspace"><X size={19} /></button></header>
      <div className="task-workspace__grid">
        <aside className="task-editor"><div className="task-editor__heading"><div><span>Roadmap task</span><h3>Make it your own</h3></div><Button variant="ghost" onClick={() => setEditing((value) => !value)}><Pencil size={14} /> {editing ? "Cancel" : "Edit task"}</Button></div>
          {editing ? <form onSubmit={submitEdit}><label className="field"><span>Task title</span><input required minLength={3} value={title} onChange={(event) => setTitle(event.target.value)} /></label><label className="field"><span>What does done look like?</span><textarea required minLength={3} value={description} onChange={(event) => setDescription(event.target.value)} /></label><label className="field"><span>Estimated minutes</span><input required type="number" min={5} max={480} value={minutes} onChange={(event) => setMinutes(event.target.value)} /></label><ErrorBanner message={save.error} onClose={save.clearError} /><Button loading={save.loading}>Save task</Button></form> : <div className="task-editor__preview"><p>{task.description}</p><strong>{task.estimatedMinutes} minutes</strong><small>Edits are saved to your roadmap immediately.</small></div>}
        </aside>
        <section className="task-chat"><div className="task-chat__heading"><div><span>Creator Compass AI</span><h3>Talk through this task</h3></div><small>Private to this task</small></div><ErrorBanner message={history.error || send.error} onClose={() => { history.clearError(); send.clearError(); }} />
          <div className="task-chat__messages">{messages.length === 0 ? <p className="task-chat__empty">Ask for a starting point, feedback, examples, or help with an attachment.</p> : messages.map((item) => <article key={item.id} className={`chat-message ${item.role}`}><strong>{item.role === "assistant" ? "Creator Compass AI" : "You"}</strong>{item.attachmentName && <small><Paperclip size={12} /> {item.attachmentName}</small>}{item.text && <p>{item.text}</p>}</article>)}</div>
          <form className="task-chat__composer" onSubmit={submitChat}><textarea value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Ask about this task…" maxLength={6000} /><div>{attachment ? <span className="attachment-chip"><Paperclip size={13} /> {attachment.name}<button type="button" onClick={() => setAttachment(null)} aria-label="Remove attachment"><X size={13} /></button></span> : <label className="attach-button"><Paperclip size={15} /> Attach<input type="file" accept="image/*,application/pdf,text/plain,.md,.csv" onChange={chooseAttachment} /></label>}<Button type="submit" loading={send.loading}><Send size={15} /> Send</Button></div></form>
        </section>
      </div>
    </section>
  </div>;
}
