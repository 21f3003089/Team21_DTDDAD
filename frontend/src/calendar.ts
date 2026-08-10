import type { PlanTask, Project } from "./types";

export type CalendarView = "month" | "week" | "agenda";
export interface CalendarItem { project: Project; task: PlanTask; color: string }

export const PROJECT_COLORS = ["#7c5cff", "#ff6b6b", "#24b47e", "#246bfd", "#f4a340"];
export const isoDate = (value: Date) => `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
export const fromIsoDate = (value: string) => { const [year, month, day] = value.split("-").map(Number); return new Date(year, month - 1, day); };
export const addDays = (value: Date, amount: number) => { const next = new Date(value); next.setDate(next.getDate() + amount); return next; };
export const startOfWeek = (value: Date) => addDays(value, -((value.getDay() + 6) % 7));
export const sameDay = (a: Date, b: Date) => isoDate(a) === isoDate(b);
export const projectColor = (project: Project) => PROJECT_COLORS[Math.abs([...project.id].reduce((sum, char) => sum + char.charCodeAt(0), 0)) % PROJECT_COLORS.length];

export function calendarItems(projects: Project[]): CalendarItem[] {
  return projects.filter((project) => project.status !== "archived").flatMap((project) =>
    project.tasks.map((task) => ({ project, task, color: projectColor(project) }))
  );
}

export function monthDays(anchor: Date): Date[] {
  const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  const start = startOfWeek(first);
  return Array.from({ length: 42 }, (_, index) => addDays(start, index));
}

export function formatLongDate(value: Date) {
  return new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" }).format(value);
}

export function formatMonth(value: Date) {
  return new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }).format(value);
}

export function formatTime(value: string | null) {
  if (!value) return "Any time";
  const [hour, minute] = value.split(":").map(Number);
  return new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(new Date(2020, 0, 1, hour, minute));
}

export function taskDateLabel(task: PlanTask) {
  if (!task.scheduledDate) return "Unscheduled";
  return `${new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(fromIsoDate(task.scheduledDate))}${task.scheduledTime ? ` · ${formatTime(task.scheduledTime)}` : ""}`;
}
