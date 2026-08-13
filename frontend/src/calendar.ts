import type { MilestoneType } from "./types";

/**
 * Date arithmetic, in local time.
 *
 * Everything here works on `YYYY-MM-DD` strings rather than `Date` objects,
 * because the calendar's questions are all about *days*, and `Date` drags a
 * timezone into every comparison. An earlier build lost a day either side of
 * midnight UTC for exactly that reason.
 */

export type CalendarView = "month" | "week" | "agenda";

/** One colour per milestone type, so the calendar is readable at a glance. */
export const TYPE_COLOR: Record<MilestoneType, string> = {
  capture: "#f4a340",
  develop: "#f0803c",
  plan: "#7c5cff",
  research: "#246bfd",
  practice: "#00a0b0",
  draft: "#7c5cff",
  review: "#24b47e",
  publish: "#ff5c8a",
  reflect: "#8a7cff",
};

export const isoDate = (value: Date) =>
  `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;

export const fromIsoDate = (value: string) => {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
};

export const addDays = (value: Date, amount: number) => {
  const next = new Date(value);
  next.setDate(next.getDate() + amount);
  return next;
};

export const startOfWeek = (value: Date) => addDays(value, -((value.getDay() + 6) % 7));
export const sameDay = (a: Date, b: Date) => isoDate(a) === isoDate(b);

export const WEEKDAY_INDEX: Record<string, number> = {
  Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 0,
};

export function formatDay(iso: string) {
  return new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric" }).format(fromIsoDate(iso));
}

export function formatLongDate(value: Date) {
  return new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" }).format(value);
}

export function formatTime(value: string) {
  const [hour, minute] = value.split(":").map(Number);
  const date = new Date();
  date.setHours(hour, minute, 0, 0);
  return new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(date);
}

/**
 * The next `count` dates falling on the creator's chosen working days.
 *
 * Suggestions never land on a day someone said they were unavailable — that was
 * the point of asking, and a planner that ignores the answer is worse than one
 * that never asked.
 */
export function upcomingWorkingDays(days: string[], count: number, from = new Date()): string[] {
  const wanted = new Set(days.map((day) => WEEKDAY_INDEX[day]).filter((value) => value !== undefined));
  if (!wanted.size) return Array.from({ length: count }, (_, index) => isoDate(addDays(from, index + 1)));

  const out: string[] = [];
  let cursor = new Date(from);
  for (let step = 0; step < 60 && out.length < count; step += 1) {
    cursor = addDays(cursor, 1);
    if (wanted.has(cursor.getDay())) out.push(isoDate(cursor));
  }
  return out;
}

/** Calendar grid for a month, padded to whole weeks starting Monday. */
export function monthGrid(anchor: Date): Date[] {
  const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  const start = startOfWeek(first);
  return Array.from({ length: 42 }, (_, index) => addDays(start, index));
}
