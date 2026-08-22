import { CYCLE_DAYS } from "../data/buildCycle";
import { cycleComplete, milestoneStates, nextMilestone, weekProgress } from "./completion";
import type { MilestoneState } from "./completion";
import { badges, coins, streak, today } from "./rewards";
import type { CompassState, Piece } from "../types";

/**
 * Everything the screens read, computed once.
 *
 * The rule this enforces: no screen derives its own version of "what should I
 * do next" or "how far through am I". They all read the same functions, so Home,
 * the Roadmap and the Studio physically cannot disagree — which they used to,
 * routinely.
 */

export interface CycleStatus {
  dayOfCycle: number;
  daysRemaining: number;
  cycleDays: number;
  timeUp: boolean;
  workDone: boolean;
  /** Either ending has arrived: there is a review waiting. */
  needsReview: boolean;
  number: number;
}

export function cycleStatus(state: CompassState, states: MilestoneState[]): CycleStatus | null {
  if (!state.cycle) return null;
  const started = new Date(state.cycle.startedAt).getTime();
  const elapsedDays = Math.floor((Date.now() - started) / 86400000);
  const timeUp = Date.now() >= new Date(state.cycle.endsAt).getTime();
  const workDone = cycleComplete(states);
  return {
    dayOfCycle: Math.max(1, Math.min(CYCLE_DAYS, elapsedDays + 1)),
    daysRemaining: Math.max(0, CYCLE_DAYS - elapsedDays),
    cycleDays: CYCLE_DAYS,
    timeUp,
    workDone,
    needsReview: timeUp || workDone,
    number: state.cycle.number,
  };
}

/** The piece currently being worked on, and the one the Studio should open. */
export function activePiece(state: CompassState): Piece | null {
  return state.pieces.find((piece) => !piece.publishedAt) ?? state.pieces[state.pieces.length - 1] ?? null;
}

export function pieceFor(state: CompassState, pieceId: string | null): Piece | null {
  return state.pieces.find((piece) => piece.id === pieceId) ?? null;
}

/**
 * Work that was scheduled for a day now past and still is not done.
 *
 * Only scheduled milestones can slip — an unscheduled one has no promise to
 * break — which is why nothing nags a creator who never opened the calendar.
 */
export function overdue(state: CompassState, states: MilestoneState[]): MilestoneState[] {
  const now = today();
  return states.filter(
    (item) => !item.done && !item.locked && item.milestone.scheduledFor && item.milestone.scheduledFor < now,
  );
}

export function scheduledOn(states: MilestoneState[], date: string): MilestoneState[] {
  return states
    .filter((item) => item.milestone.scheduledFor === date)
    .sort((a, b) => (a.milestone.scheduledTime ?? "99:99").localeCompare(b.milestone.scheduledTime ?? "99:99"));
}

export interface Snapshot {
  states: MilestoneState[];
  next: MilestoneState | null;
  status: CycleStatus | null;
  overdue: MilestoneState[];
  piece: Piece | null;
  coins: number;
  streak: number;
  badgeCount: number;
  weeks: ReturnType<typeof weekProgress>[];
  published: number;
  currentWeek: number;
  capacity: ReturnType<typeof scheduleCapacity>;
}

export function scheduleCapacity(state: CompassState, states: MilestoneState[]) {
  if (!state.profile) return [];
  const byDate = new Map<string, MilestoneState[]>();
  states.filter((item) => !item.done && item.milestone.scheduledFor).forEach((item) => {
    const date = item.milestone.scheduledFor!;
    byDate.set(date, [...(byDate.get(date) ?? []), item]);
  });
  return [...byDate.entries()].map(([date, items]) => {
    const weekday = new Date(`${date}T12:00:00`).toLocaleDateString("en-GB", { weekday: "short" });
    const availableMinutes = Math.round((state.profile!.hoursByDay?.[weekday] ?? state.profile!.hoursPerWeek / Math.max(1, state.profile!.days.length)) * 60);
    const plannedMinutes = items.reduce((sum, item) => sum + item.milestone.minutes, 0);
    return { date, weekday, items, availableMinutes, plannedMinutes, remainingMinutes: availableMinutes - plannedMinutes, overloaded: plannedMinutes > availableMinutes };
  }).sort((a, b) => a.date.localeCompare(b.date));
}

/** One call, everything a screen needs. Memoise at the call site. */
export function snapshot(state: CompassState): Snapshot {
  const states = milestoneStates(state);
  const status = cycleStatus(state, states);
  const weeks = (state.cycle?.weeks ?? []).map((week) => weekProgress(states, week.week));
  const next = nextMilestone(states);
  return {
    states,
    next,
    status,
    overdue: overdue(state, states),
    piece: activePiece(state),
    coins: coins(state),
    streak: streak(state),
    badgeCount: badges(state).length,
    weeks,
    published: state.pieces.filter((piece) => piece.publishedAt).length,
    currentWeek: next?.milestone.week ?? state.cycle?.weeks.length ?? 1,
    capacity: scheduleCapacity(state, states),
  };
}
