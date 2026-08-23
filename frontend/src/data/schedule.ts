import { addDays, fromIsoDate, isoDate, WEEKDAY_INDEX } from "../calendar";
import type { Milestone, Profile } from "../types";

export interface ScheduleChange {
  milestoneId: string;
  title: string;
  from: string | null;
  to: string | null;
}

export interface SchedulePreview {
  changes: ScheduleChange[];
  deferredIds: string[];
  error: string | null;
}

/** Reflows one milestone and every incomplete dependency after it. */
export function previewCascade(args: {
  milestones: Milestone[];
  doneIds: Set<string>;
  profile: Profile;
  milestoneId: string;
  targetDate: string;
  maxDate: string;
  lighten?: boolean;
}): SchedulePreview {
  const ordered = [...args.milestones].sort((a, b) => a.week - b.week || a.order - b.order);
  const start = ordered.findIndex((item) => item.id === args.milestoneId);
  if (start < 0) return { changes: [], deferredIds: [], error: "That task is no longer in this plan." };
  if (args.targetDate < isoDate(new Date())) return { changes: [], deferredIds: [], error: "Choose today or a future creation day." };
  if (args.targetDate > args.maxDate) return { changes: [], deferredIds: [], error: "That date falls outside this four-week cycle." };

  const wanted = new Set(args.profile.days.map((day) => WEEKDAY_INDEX[day]));
  if (!wanted.has(fromIsoDate(args.targetDate).getDay())) {
    return { changes: [], deferredIds: [], error: "Choose one of your selected creation days." };
  }

  const moving = ordered.slice(start).filter((item) => !args.doneIds.has(item.id));
  const movingIds = new Set(moving.map((item) => item.id));
  const deferredIds = args.lighten ? moving.filter((item) => !item.required).map((item) => item.id) : [];
  const deferred = new Set(deferredIds);
  const used = new Map<string, number>();
  ordered.filter((item) => !movingIds.has(item.id) && item.scheduledFor).forEach((item) => {
    used.set(item.scheduledFor!, (used.get(item.scheduledFor!) ?? 0) + item.minutes);
  });

  const changes: ScheduleChange[] = [];
  let cursor = args.targetDate;
  for (const milestone of moving) {
    if (deferred.has(milestone.id)) {
      changes.push({ milestoneId: milestone.id, title: milestone.title, from: milestone.scheduledFor, to: null });
      continue;
    }
    let date = cursor;
    let placed = false;
    for (let attempts = 0; attempts < 60; attempts += 1) {
      if (date > args.maxDate) break;
      const weekday = fromIsoDate(date).toLocaleDateString("en-GB", { weekday: "short" });
      const capacity = Math.max(30, Math.round((args.profile.hoursByDay?.[weekday] ?? args.profile.hoursPerWeek / Math.max(1, args.profile.days.length)) * 60));
      const consumed = used.get(date) ?? 0;
      if (wanted.has(fromIsoDate(date).getDay()) && (consumed === 0 || consumed + milestone.minutes <= capacity)) {
        used.set(date, consumed + milestone.minutes);
        changes.push({ milestoneId: milestone.id, title: milestone.title, from: milestone.scheduledFor, to: date });
        cursor = date;
        placed = true;
        break;
      }
      date = isoDate(addDays(fromIsoDate(date), 1));
    }
    if (!placed) {
      return { changes: [], deferredIds: [], error: "There is not enough room before this cycle ends. Choose an earlier date or use a lighter comeback plan." };
    }
  }

  return { changes: changes.filter((item) => item.from !== item.to), deferredIds, error: null };
}
