import { useMemo, useState } from "react";
import { api } from "../api/client";
import { calendarItems, type CalendarItem, type CalendarView, fromIsoDate, isOverdue, isoDate } from "../calendar";
import { useMutation } from "./useMutation";
import type { CreatorState, MutationEnvelope, ProjectStatus } from "../types";

const UNDO_WINDOW_MS = 8000;
const DATE_KEY = "planner-selected-date";
const VIEW_KEY = "planner-calendar-view";

export interface TaskPatch {
  done?: boolean;
  scheduledDate?: string | null;
  scheduledTime?: string | null;
  minutes?: number;
}

/**
 * All planner state and every mutation it performs.
 *
 * The screen was accumulating fetch calls, optimistic merges, undo timers and
 * selection fallbacks inline. Keeping them here leaves the component to do
 * layout and nothing else, and makes the awkward parts — which project stays
 * selected after archiving, how long undo lasts — findable in one place.
 */
export function usePlannerBoard(data: CreatorState, applyMutation: (envelope: MutationEnvelope) => void) {
  const { projects } = data;
  const selectable = projects.filter((project) => project.status !== "archived");

  const [selectedId, setSelectedId] = useState<string | undefined>(data.focusProjectId || selectable[0]?.id);
  // Fall back within the selectable set: an archived project used to stay
  // selected and rendered while no longer appearing among the options, leaving
  // the control showing a value that matched nothing.
  const project = selectable.find((item) => item.id === selectedId) || selectable[0];

  const [selectedDate, setSelectedDate] = useState(() => {
    const stored = localStorage.getItem(DATE_KEY);
    return stored ? fromIsoDate(stored) : new Date();
  });
  const [view, setViewState] = useState<CalendarView>(
    () => (localStorage.getItem(VIEW_KEY) as CalendarView) || "month",
  );
  const [selectedItem, setSelectedItem] = useState<CalendarItem | null>(null);
  const [notice, setNotice] = useState("");
  const [undo, setUndo] = useState<{ id: string; status: ProjectStatus; label: string } | null>(null);

  const updateTask = useMutation(api.updateTask);
  const updateProject = useMutation(api.updateProject);

  const items = useMemo(() => calendarItems(projects), [projects]);
  // Matches the backend's notion of missed work: paused and published projects
  // are not chasing the creator for attention.
  const overdue = useMemo(
    () => items.filter((item) => item.project.status === "active" && isOverdue(item.task)),
    [items],
  );
  const looseItems = useMemo(
    () => items.filter((item) => !item.task.scheduledDate && item.project.status === "active"),
    [items],
  );

  function chooseDate(date: Date) {
    setSelectedDate(date);
    localStorage.setItem(DATE_KEY, isoDate(date));
  }

  function chooseView(next: CalendarView) {
    setViewState(next);
    localStorage.setItem(VIEW_KEY, next);
  }

  async function patchTask(item: CalendarItem, patch: TaskPatch) {
    setNotice("Saving…");
    try {
      const result = await updateTask.mutate(item.project.id, item.task.id, patch);
      applyMutation(result);
      setSelectedItem((current) => current && current.task.id === item.task.id
        ? {
          ...current,
          project: result.project,
          task: result.project.tasks.find((task) => task.id === item.task.id) || current.task,
        }
        : current);
      setNotice("Saved");
      window.setTimeout(() => setNotice(""), 1400);
    } catch {
      setNotice("");
    }
  }

  async function changeProject(
    patch: { status?: ProjectStatus; focused?: boolean; publishTarget?: string | null },
    undoLabel?: string,
  ) {
    if (!project) return;
    const previous = project.status;
    try {
      applyMutation(await updateProject.mutate(project.id, patch));
      if (patch.status && patch.status !== "active") {
        setUndo({ id: project.id, status: previous, label: undoLabel || patch.status });
        window.setTimeout(() => setUndo((current) => (current?.id === project.id ? null : current)), UNDO_WINDOW_MS);
        setSelectedId(selectable.find((item) => item.id !== project.id && item.status === "active")?.id);
      }
    } catch { /* surfaced through `error` */ }
  }

  async function undoStatusChange() {
    if (!undo) return;
    try {
      applyMutation(await updateProject.mutate(undo.id, { status: undo.status }));
      setSelectedId(undo.id);
      setUndo(null);
    } catch { /* surfaced through `error` */ }
  }

  return {
    project,
    selectable,
    selectedId: project?.id,
    setSelectedId,
    selectedDate,
    chooseDate,
    view,
    chooseView,
    selectedItem,
    setSelectedItem,
    items,
    overdue,
    looseItems,
    notice,
    undo,
    undoStatusChange,
    patchTask,
    changeProject,
    busy: updateTask.loading,
    error: updateTask.error || updateProject.error,
  };
}
