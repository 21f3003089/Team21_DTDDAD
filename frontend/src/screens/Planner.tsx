import { Archive, CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, Clock3, FolderKanban, Mic, Pause, RotateCcw, Sparkles, WandSparkles, X } from "lucide-react";
import { useMemo, useState } from "react";
import { api } from "../api/client";
import { addDays, calendarItems, type CalendarItem, type CalendarView, formatLongDate, formatMonth, formatTime, fromIsoDate, isoDate, monthDays, projectColor, sameDay, startOfWeek, taskDateLabel } from "../calendar";
import { useMutation } from "../hooks/useMutation";
import { useRecorder } from "../hooks/useRecorder";
import { Button, Card, ErrorBanner, PageHeader } from "../components/ui";
import { CreatorBot } from "../components/CreatorBot";
import type { CreatorState, PracticeFeedback, PrePublishResult, Project, ProjectStatus } from "../types";

interface PlannerProps { projects: Project[]; focusProjectId: string | null; onStateChange: (patch: Partial<CreatorState>) => void; onPublished: () => void }

export function Planner({ projects, focusProjectId, onStateChange, onPublished }: PlannerProps) {
  const activeProjects = projects.filter((item) => item.status !== "archived");
  const [selectedId, setSelectedId] = useState<string | undefined>(focusProjectId || activeProjects[0]?.id);
  const project = projects.find((item) => item.id === selectedId) || activeProjects[0];
  const storedDate = localStorage.getItem("planner-selected-date");
  const [selectedDate, setSelectedDate] = useState(() => storedDate ? fromIsoDate(storedDate) : new Date());
  const [view, setViewState] = useState<CalendarView>(() => (localStorage.getItem("planner-calendar-view") as CalendarView) || "month");
  const [selectedItem, setSelectedItem] = useState<CalendarItem | null>(null);
  const [notice, setNotice] = useState("");
  const updateTask = useMutation(api.updateTask);
  const updateProject = useMutation(api.updateProject);
  const items = useMemo(() => calendarItems(projects), [projects]);

  if (!project) return <EmptyPlanner />;
  const done = project.tasks.filter((task) => task.done).length;
  const projectItems = items.filter((item) => item.project.id === project.id);

  function chooseDate(date: Date) { setSelectedDate(date); localStorage.setItem("planner-selected-date", isoDate(date)); }
  function chooseView(next: CalendarView) { setViewState(next); localStorage.setItem("planner-calendar-view", next); }
  function mergeProject(updated: Project, rewards?: CreatorState["rewards"]) {
    onStateChange({ projects: projects.map((item) => item.id === updated.id ? updated : item), ...(rewards ? { rewards } : {}) });
    setSelectedItem((current) => current?.project.id === updated.id ? { ...current, project: updated, task: updated.tasks.find((task) => task.id === current.task.id) || current.task } : current);
  }
  async function patchTask(item: CalendarItem, patch: {done?: boolean; scheduledDate?: string | null; scheduledTime?: string | null}) {
    const original = item.project;
    const optimistic = { ...original, tasks: original.tasks.map((task) => task.id === item.task.id ? { ...task, ...patch } : task) };
    mergeProject(optimistic); setNotice("Saving…");
    try { const result = await updateTask.mutate(item.project.id, item.task.id, patch); mergeProject(result.project, result.rewards); setNotice("Saved"); window.setTimeout(() => setNotice(""), 1400); }
    catch { mergeProject(original); setNotice(""); }
  }
  async function changeProject(patch: {status?: ProjectStatus; focused?: boolean; publishTarget?: string | null}) {
    try { const result = await updateProject.mutate(project.id, patch); mergeProject(result.project); onStateChange({ focusProjectId: result.focusProjectId }); }
    catch {}
  }
  function dropOn(date: Date, time: string | null = null) {
    return (event: React.DragEvent) => { event.preventDefault(); const [projectId, taskId] = event.dataTransfer.getData("text/plain").split("|"); const item = items.find((candidate) => candidate.project.id === projectId && candidate.task.id === taskId); if (item) patchTask(item, { scheduledDate: isoDate(date), scheduledTime: time }); };
  }

  return <div className="planner-page">
    <PageHeader eyebrow="Creator studio · Planner" title="Make time for the work that matters." description="A real calendar for every small step between idea and finished project." action={<div className="planner-mascot"><CreatorBot mood="planning" /></div>} />
    <ErrorBanner message={updateTask.error || updateProject.error} />
    <div className="planner-commandbar">
      <label className="project-select"><FolderKanban size={16} /><select value={project.id} onChange={(event) => setSelectedId(event.target.value)}>{activeProjects.map((item) => <option value={item.id} key={item.id}>{item.id === focusProjectId ? "★ " : ""}{item.title}</option>)}</select><ChevronDown size={14} /></label>
      <div className="calendar-nav"><button aria-label="Previous period" onClick={() => chooseDate(view === "month" ? new Date(selectedDate.getFullYear(), selectedDate.getMonth() - 1, 1) : addDays(selectedDate, -7))}><ChevronLeft /></button><button className="today-button" onClick={() => chooseDate(new Date())}>Today</button><button aria-label="Next period" onClick={() => chooseDate(view === "month" ? new Date(selectedDate.getFullYear(), selectedDate.getMonth() + 1, 1) : addDays(selectedDate, 7))}><ChevronRight /></button></div>
      <div className="view-switch" aria-label="Calendar view">{(["month", "week", "agenda"] as CalendarView[]).map((option) => <button key={option} className={view === option ? "active" : ""} onClick={() => chooseView(option)}>{option}</button>)}</div>
    </div>
    <div className="planner-summary">
      <div><span className="project-dot" style={{ background: projectColor(project) }} /><div><small>Focus project</small><strong>{project.title}</strong></div></div>
      <div className="summary-progress"><span>{done}/{project.tasks.length} complete</span><i><b style={{ width: `${project.tasks.length ? done / project.tasks.length * 100 : 0}%`, background: projectColor(project) }} /></i></div>
      <label><small>Publish target</small><input type="date" value={project.publishTarget || ""} onChange={(event) => changeProject({ publishTarget: event.target.value || null })} /></label>
      <div className="project-actions">{project.id !== focusProjectId && <button onClick={() => changeProject({ focused: true })}>Make focus</button>}<button onClick={() => changeProject({ status: "paused" })}><Pause size={14} /> Pause</button><button onClick={() => changeProject({ status: "archived" })}><Archive size={14} /> Archive</button></div>
    </div>
    <section className="calendar-stage">
      <div className="calendar-title"><div><span>{view === "agenda" ? formatLongDate(selectedDate) : formatMonth(selectedDate)}</span><small>{projectItems.filter((item) => item.task.scheduledDate).length} scheduled blocks</small></div>{notice && <em>{notice}</em>}</div>
      {view === "month" && <MonthView anchor={selectedDate} selected={selectedDate} items={items} onSelectDate={chooseDate} onSelectItem={setSelectedItem} onDrop={dropOn} />}
      {view === "week" && <WeekView anchor={selectedDate} items={items} onSelectDate={chooseDate} onSelectItem={setSelectedItem} onDrop={dropOn} />}
      {view === "agenda" && <AgendaView date={selectedDate} items={items} onSelectItem={setSelectedItem} />}
    </section>
    <UnscheduledTray items={items.filter((item) => !item.task.scheduledDate)} onSelectItem={setSelectedItem} />
    <HandoffCards project={project} onPublished={onPublished} />
    {selectedItem && <TaskDrawer item={selectedItem} busy={updateTask.loading} onClose={() => setSelectedItem(null)} onPatch={(patch) => patchTask(selectedItem, patch)} />}
  </div>;
}

function draggableProps(item: CalendarItem) { return { draggable: true, onDragStart: (event: React.DragEvent) => event.dataTransfer.setData("text/plain", `${item.project.id}|${item.task.id}`) }; }

function MonthView({ anchor, selected, items, onSelectDate, onSelectItem, onDrop }: { anchor: Date; selected: Date; items: CalendarItem[]; onSelectDate: (date: Date) => void; onSelectItem: (item: CalendarItem) => void; onDrop: (date: Date) => (event: React.DragEvent) => void }) {
  const today = new Date();
  return <div className="month-calendar"><div className="weekday-row">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => <span key={day}>{day}</span>)}</div><div className="month-grid">{monthDays(anchor).map((date) => { const dateItems = items.filter((item) => item.task.scheduledDate === isoDate(date)); return <div key={isoDate(date)} role="button" tabIndex={0} className={`month-day ${date.getMonth() !== anchor.getMonth() ? "outside" : ""} ${sameDay(date, today) ? "today" : ""} ${sameDay(date, selected) ? "selected" : ""}`} onClick={() => onSelectDate(date)} onKeyDown={(event) => event.key === "Enter" && onSelectDate(date)} onDragOver={(event) => event.preventDefault()} onDrop={onDrop(date)}><span className="day-number">{date.getDate()}</span><div className="day-cards">{dateItems.slice(0, 3).map((item) => <button key={item.task.id} {...draggableProps(item)} className={item.task.done ? "done" : ""} style={{ "--project": item.color } as React.CSSProperties} onClick={(event) => { event.stopPropagation(); onSelectItem(item); }}><i /> <span>{item.task.scheduledTime && <small>{formatTime(item.task.scheduledTime)}</small>}{item.task.title}</span></button>)}{dateItems.length > 3 && <em>+{dateItems.length - 3} more</em>}</div></div>; })}</div></div>;
}

function WeekView({ anchor, items, onSelectDate, onSelectItem, onDrop }: { anchor: Date; items: CalendarItem[]; onSelectDate: (date: Date) => void; onSelectItem: (item: CalendarItem) => void; onDrop: (date: Date, time: string | null) => (event: React.DragEvent) => void }) {
  const start = startOfWeek(anchor); const days = Array.from({ length: 7 }, (_, index) => addDays(start, index)); const slots = ["08:00", "10:00", "12:00", "14:00", "16:00", "18:00", "20:00"];
  return <div className="week-scroll"><div className="week-calendar"><div className="week-corner" />{days.map((day) => <button key={isoDate(day)} className={sameDay(day, new Date()) ? "today" : ""} onClick={() => onSelectDate(day)}><small>{new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(day)}</small><strong>{day.getDate()}</strong></button>)}{slots.map((slot) => <div className="week-row" key={slot}><span>{formatTime(slot)}</span>{days.map((day) => { const blockItems = items.filter((item) => item.task.scheduledDate === isoDate(day) && (item.task.scheduledTime || "08:00").slice(0, 2) === slot.slice(0, 2)); return <div key={isoDate(day)} onDragOver={(event) => event.preventDefault()} onDrop={onDrop(day, slot)}>{blockItems.map((item) => <button key={item.task.id} {...draggableProps(item)} style={{ "--project": item.color } as React.CSSProperties} onClick={() => onSelectItem(item)}>{item.task.title}<small>{item.task.minutes}m</small></button>)}</div>; })}</div>)}</div></div>;
}

function AgendaView({ date, items, onSelectItem }: { date: Date; items: CalendarItem[]; onSelectItem: (item: CalendarItem) => void }) {
  const dateItems = items.filter((item) => item.task.scheduledDate === isoDate(date)).sort((a, b) => (a.task.scheduledTime || "99:00").localeCompare(b.task.scheduledTime || "99:00"));
  return <div className="agenda-view">{dateItems.length ? dateItems.map((item) => <button key={item.task.id} style={{ "--project": item.color } as React.CSSProperties} onClick={() => onSelectItem(item)}><span>{item.task.scheduledTime ? formatTime(item.task.scheduledTime) : "Flexible"}</span><i /><div><strong>{item.task.title}</strong><small>{item.project.title} · {item.task.type} · {item.task.minutes} minutes</small></div>{item.task.done && <Check />}</button>) : <div className="agenda-empty"><CalendarDays /><h3>A clear day.</h3><p>Drag an unscheduled block here or enjoy the breathing room.</p></div>}</div>;
}

function UnscheduledTray({ items, onSelectItem }: { items: CalendarItem[]; onSelectItem: (item: CalendarItem) => void }) { return <section className="unscheduled-tray"><div><span className="card-kicker">Loose blocks</span><h3>Unscheduled</h3><p>Drag a block onto the calendar when you find the right pocket of time.</p></div><div>{items.length ? items.map((item) => <button key={item.task.id} {...draggableProps(item)} style={{ "--project": item.color } as React.CSSProperties} onClick={() => onSelectItem(item)}><i /><span><strong>{item.task.title}</strong><small>{item.project.title} · {item.task.minutes}m</small></span></button>) : <span className="all-scheduled"><Check /> Everything has a place</span>}</div></section>; }

function TaskDrawer({ item, busy, onClose, onPatch }: { item: CalendarItem; busy: boolean; onClose: () => void; onPatch: (patch: {done?: boolean; scheduledDate?: string | null; scheduledTime?: string | null}) => void }) {
  return <div className="drawer-scrim" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><aside className="task-drawer" aria-label="Task details"><button className="drawer-close" onClick={onClose} aria-label="Close task details"><X /></button><span className="drawer-project"><i style={{ background: item.color }} />{item.project.title}</span><h2>{item.task.title}</h2><p>{item.task.type} block · {item.task.minutes} minutes</p><div className="drawer-form"><label>Scheduled date<input type="date" value={item.task.scheduledDate || ""} onChange={(event) => onPatch({ scheduledDate: event.target.value || null })} /></label><label>Start time<input type="time" value={item.task.scheduledTime || ""} disabled={!item.task.scheduledDate} onChange={(event) => onPatch({ scheduledTime: event.target.value || null })} /></label></div><div className="drawer-meta"><Clock3 /><span>{taskDateLabel(item.task)}</span></div><Button loading={busy} onClick={() => onPatch({ done: !item.task.done })}>{item.task.done ? <RotateCcw /> : <Check />}{item.task.done ? "Reopen block" : "Mark complete"}</Button>{item.task.scheduledDate && <Button variant="ghost" onClick={() => onPatch({ scheduledDate: null, scheduledTime: null })}>Move to unscheduled</Button>}</aside></div>;
}

function HandoffCards({ project, onPublished }: { project: Project; onPublished: () => void }) {
  const [feedback, setFeedback] = useState<PracticeFeedback | null>(null); const [draft, setDraft] = useState(""); const [check, setCheck] = useState<PrePublishResult | null>(null);
  const practice = useMutation(api.practice); const review = useMutation(api.prepublish); const publish = useMutation(api.publish); const recorder = useRecorder(async (data) => { try { setFeedback((await practice.mutate(data)).feedback); } catch {} });
  return <section className="handoff-section"><div className="section-title"><div><h2>Continue with your creator tools</h2><p>These teammates take over when your production plan reaches the right moment.</p></div></div><div className="handoff-grid"><Card><span className="card-kicker">Confidence Coach</span><h3>Practice privately</h3><p>Record one take and get delivery feedback.</p><Button variant="secondary" loading={practice.loading} onClick={recorder.toggle}><Mic />{recorder.recording ? "Finish recording" : "Start practice"}</Button>{feedback && <small>{feedback.score}/100 · {feedback.nextTakePrompt}</small>}</Card><Card><span className="card-kicker">Recovery Mode</span><h3>Plans can bend</h3><p>Ask for a lighter path when the week changes.</p><Button variant="ghost"><RotateCcw /> Make plan lighter</Button></Card><Card><span className="card-kicker">Pre-Publish Check</span><h3>Review before sharing</h3><textarea value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Paste your finished draft…" /><Button loading={review.loading} onClick={async () => { try { setCheck(await review.mutate(draft, project.direction)); } catch {} }}><WandSparkles /> Review draft</Button>{check && <div className="mini-check"><strong>{check.score}/100</strong><span>{check.ready ? "Ready when you are" : "Revise and check again"}</span>{check.ready && <Button loading={publish.loading} onClick={async () => { try { await publish.mutate(project.id); onPublished(); } catch {} }}>Mark published</Button>}</div>}</Card></div></section>;
}

function EmptyPlanner() { return <div className="empty-state planner-empty"><CreatorBot mood="empty" /><span className="card-kicker">Your studio is ready</span><h1>No active project yet</h1><p>Choose a direction in Ideas and its production blocks will appear here.</p></div>; }
