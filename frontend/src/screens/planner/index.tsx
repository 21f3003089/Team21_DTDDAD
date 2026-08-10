import { Archive, ChevronDown, ChevronLeft, ChevronRight, FolderKanban, LifeBuoy, Pause, Play, Star, Undo2 } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { addDays, type CalendarView, formatLongDate, formatMonth, fromIsoDate, isoDate, projectColor } from "../../calendar";
import { Button, ErrorBanner, PageHeader } from "../../components/ui";
import { CreatorBot } from "../../components/CreatorBot";
import { usePlannerBoard } from "../../hooks/usePlannerBoard";
import { paths } from "../../routes";
import { HandoffCards } from "./HandoffCards";
import { RecoveryOverlay } from "./RecoveryOverlay";
import { TaskDrawer } from "./TaskDrawer";
import { AgendaView, MonthView, parseDragPayload, UnscheduledTray, WeekView } from "./views";
import type { CreatorState, MutationEnvelope, Project, ProjectStatus } from "../../types";

const PROJECT_STATUS_LABEL: Record<ProjectStatus, string> = {
  active: "Focus project",
  paused: "Paused project",
  archived: "Archived project",
  published: "Published project",
};

/**
 * What moving the publish target actually means, in plain language.
 *
 * The date input used to change the deadline silently. Saying what the new date
 * implies — how much runway is left, or that work is now scheduled past it — is
 * what turns a bare form control into a decision the creator makes with their
 * eyes open. Notably it does *not* require pausing the project first: the whole
 * product is built on plans bending, so moving a date is ordinary, not
 * exceptional.
 */
function publishTargetNote(project: Project, today: Date): { tone: string; message: string } {
  const remaining = project.tasks.filter((task) => !task.done).length;
  if (project.status === "published") return { tone: "ok", message: "Published — the date is now history." };
  if (!project.publishTarget) {
    return { tone: "muted", message: "No date set yet." };
  }
  const target = fromIsoDate(project.publishTarget);
  const days = Math.round((target.getTime() - new Date(today.toDateString()).getTime()) / 86_400_000);
  const scheduledAfter = project.tasks.filter(
    (task) => !task.done && task.scheduledDate && task.scheduledDate > project.publishTarget!,
  ).length;

  if (days < 0) return { tone: "caution", message: `Passed ${Math.abs(days)} day${Math.abs(days) === 1 ? "" : "s"} ago.` };
  if (scheduledAfter > 0) {
    return { tone: "caution", message: `${scheduledAfter} block${scheduledAfter === 1 ? "" : "s"} scheduled after this.` };
  }
  const dayLabel = days === 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`;
  return { tone: "ok", message: `${remaining} block${remaining === 1 ? "" : "s"} left, ${dayLabel}.` };
}

export function Planner({ data, applyMutation, onPublished }: {
  data: CreatorState;
  applyMutation: (envelope: MutationEnvelope) => void;
  onPublished: () => void;
}) {
  const navigate = useNavigate();
  const board = usePlannerBoard(data, applyMutation);
  const [showRecovery, setShowRecovery] = useState(false);
  const { project } = board;

  if (!project) return <EmptyPlanner onExplore={() => navigate(paths.ideas)} />;

  const done = project.tasks.filter((task) => task.done).length;
  const scheduledCount = board.items.filter((item) => item.project.id === project.id && item.task.scheduledDate).length;
  const targetNote = publishTargetNote(project, new Date());

  function dropOn(date: Date, time: string | null = null) {
    return (event: React.DragEvent) => {
      event.preventDefault();
      const parsed = parseDragPayload(event.dataTransfer.getData("text/plain"));
      if (!parsed) return;
      const item = board.items.find(
        (candidate) => candidate.project.id === parsed.projectId && candidate.task.id === parsed.taskId,
      );
      if (item) void board.patchTask(item, { scheduledDate: isoDate(date), scheduledTime: time });
    };
  }

  return <div className="planner-page">
    <PageHeader
      eyebrow="Creator studio · Planner"
      title="Make time for the work that matters."
      description="A real calendar for every small step between idea and finished project."
      action={<div className="planner-mascot"><CreatorBot mood="planning" /></div>}
    />
    <ErrorBanner message={board.error} />

    {board.undo && <div className="undo-bar" role="status">
      <span>Project {board.undo.label}.</span>
      <button onClick={board.undoStatusChange}><Undo2 size={14} /> Undo</button>
    </div>}

    {/* A passive prompt rather than a nag: the creator decides whether to act. */}
    {board.overdue.length > 0 && <button className="recovery-banner" onClick={() => setShowRecovery(true)}>
      <LifeBuoy size={17} />
      <span>
        <strong>{board.overdue.length} block{board.overdue.length === 1 ? "" : "s"} slipped past</strong>
        <small>A plan changed—not your potential. See a lighter way back in.</small>
      </span>
      <ChevronRight size={16} />
    </button>}

    <section className="calendar-panel">
      <div className="planner-commandbar">
        <label className="project-select">
          <FolderKanban size={16} />
          <select value={project.id} onChange={(event) => board.setSelectedId(event.target.value)}>
            {board.selectable.map((item) => <option value={item.id} key={item.id}>
              {item.id === data.focusProjectId ? "★ " : ""}{item.title}{item.status === "published" ? " · published" : ""}
            </option>)}
          </select>
          <ChevronDown size={14} />
        </label>
        <div className="calendar-nav">
          <button aria-label="Previous period" onClick={() => board.chooseDate(board.view === "month"
            ? new Date(board.selectedDate.getFullYear(), board.selectedDate.getMonth() - 1, 1)
            : addDays(board.selectedDate, -7))}><ChevronLeft /></button>
          <button className="today-button" onClick={() => board.chooseDate(new Date())}>Today</button>
          <button aria-label="Next period" onClick={() => board.chooseDate(board.view === "month"
            ? new Date(board.selectedDate.getFullYear(), board.selectedDate.getMonth() + 1, 1)
            : addDays(board.selectedDate, 7))}><ChevronRight /></button>
        </div>
        <div className="view-switch" aria-label="Calendar view">
          {(["month", "week", "agenda"] as CalendarView[]).map((option) => (
            <button key={option} className={board.view === option ? "active" : ""} onClick={() => board.chooseView(option)}>{option}</button>
          ))}
        </div>
      </div>

      <div className="planner-summary">
        <div className="summary-identity">
          <span className="project-dot" style={{ background: projectColor(project) }} />
          <div>
            <small>{PROJECT_STATUS_LABEL[project.status]}</small>
            <strong>{project.title}</strong>
          </div>
        </div>

        <div className="summary-progress">
          <span><b>{done}</b> of {project.tasks.length} blocks complete</span>
          <i><b style={{ width: `${project.tasks.length ? (done / project.tasks.length) * 100 : 0}%`, background: projectColor(project) }} /></i>
        </div>

        <label className="summary-target">
          <small>Publish target</small>
          <input
            type="date"
            value={project.publishTarget || ""}
            disabled={project.status === "published"}
            onChange={(event) => board.changeProject({ publishTarget: event.target.value || null })}
          />
          <em className={`summary-target__note ${targetNote.tone}`}>{targetNote.message}</em>
        </label>

        <div className="project-actions">
          {project.status === "active" && project.id !== data.focusProjectId && (
            <button className="action-primary" onClick={() => board.changeProject({ focused: true })}><Star size={13} /> Make focus</button>
          )}
          {project.status === "paused" && (
            <button className="action-primary" onClick={() => board.changeProject({ focused: true })}><Play size={13} /> Resume</button>
          )}
          {project.status === "active" && <>
            <button onClick={() => board.changeProject({ status: "paused" }, "paused")}><Pause size={13} /> Pause</button>
            <button onClick={() => board.changeProject({ status: "archived" }, "archived")}><Archive size={13} /> Archive</button>
          </>}
        </div>
      </div>

      <div className="calendar-stage">
        <div className="calendar-title">
          <div>
            <span>{board.view === "agenda" ? formatLongDate(board.selectedDate) : formatMonth(board.selectedDate)}</span>
            <small>{scheduledCount} scheduled blocks</small>
          </div>
          {board.notice && <em>{board.notice}</em>}
        </div>
        {board.view === "month" && <MonthView
          anchor={board.selectedDate} selected={board.selectedDate} items={board.items}
          onSelectDate={board.chooseDate} onSelectItem={board.setSelectedItem} onDrop={dropOn}
          onOverflow={(date) => { board.chooseDate(date); board.chooseView("agenda"); }}
        />}
        {board.view === "week" && <WeekView anchor={board.selectedDate} items={board.items} onSelectDate={board.chooseDate} onSelectItem={board.setSelectedItem} onDrop={dropOn} />}
        {board.view === "agenda" && <AgendaView date={board.selectedDate} items={board.items} onSelectItem={board.setSelectedItem} onDrop={dropOn} />}
      </div>

      {/* Only active projects. A paused project's loose blocks are parked by
          choice; listing them here would ask the creator to place work they have
          deliberately set aside. */}
      <UnscheduledTray items={board.looseItems} onSelectItem={board.setSelectedItem} />
    </section>

    <HandoffCards
      project={project}
      practices={data.practices}
      applyMutation={applyMutation}
      onPublished={onPublished}
      onOpenRecovery={() => setShowRecovery(true)}
      missedCount={board.overdue.length}
    />

    {board.selectedItem && <TaskDrawer
      item={board.selectedItem}
      busy={board.busy}
      onClose={() => board.setSelectedItem(null)}
      onPatch={(patch) => board.patchTask(board.selectedItem!, patch)}
      onOpenRecovery={() => { board.setSelectedItem(null); setShowRecovery(true); }}
    />}

    {showRecovery && <RecoveryOverlay onClose={() => setShowRecovery(false)} onApplied={applyMutation} />}
  </div>;
}

function EmptyPlanner({ onExplore }: { onExplore: () => void }) {
  return <div className="empty-state planner-empty">
    <CreatorBot mood="empty" />
    <span className="card-kicker">Your studio is ready</span>
    <h1>No active project yet</h1>
    <p>Choose a direction in Ideas and its production blocks will appear here.</p>
    {/* The empty state used to name the destination without offering a way there. */}
    <Button onClick={onExplore}>Find an idea</Button>
  </div>;
}
