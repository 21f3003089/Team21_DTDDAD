import { SUBSTANCE_FLOOR } from "../data/analyse";
import type { CompassState, Milestone, MilestoneType } from "../types";

/**
 * Whether a milestone is done — decided by the data, never by a checkbox.
 *
 * This is the spine of the whole prototype. Previously the roadmap kept a
 * `status` field that someone had to tick, which meant the roadmap could claim
 * work that had not happened, and real work could happen without the roadmap
 * noticing. Both were true at once, in opposite directions.
 *
 * Now every milestone names its evidence and completion is *derived*. "Capture
 * an observation" is done when an idea with enough substance exists. "Publish"
 * is done when a piece has a `publishedAt`. Nothing can be faked without doing
 * the thing, and nothing done goes unnoticed.
 *
 * A consequence worth stating: undo is free. Park the idea, delete the draft,
 * and the milestone re-opens on its own, because it was never a stored fact.
 */

export interface MilestoneState {
  milestone: Milestone;
  done: boolean;
  /** Available means: this week is open and everything before it is done. */
  available: boolean;
  locked: boolean;
  /** Human-readable evidence, shown on the card so completion is never mysterious. */
  evidence: string | null;
  /** 0–1, for milestones that can be partly satisfied. */
  progress: number;
  /** Where the work actually happens. */
  route: string;
  actionLabel: string;
}

const ROUTE: Record<MilestoneType, string> = {
  capture: "/ideas",
  develop: "/ideas",
  plan: "/studio",
  research: "/ideas",
  practice: "/practice",
  draft: "/studio",
  review: "/studio",
  publish: "/studio",
  reflect: "/progress",
};

const ACTION: Record<MilestoneType, string> = {
  capture: "Capture an idea",
  develop: "Choose an angle",
  plan: "Open the Studio",
  research: "Add what people ask",
  practice: "Open the Practice Studio",
  draft: "Write the draft",
  review: "Run the check",
  publish: "Publish it",
  reflect: "Write a reflection",
};

/**
 * How many of each evidence type a week needs before its milestones count.
 *
 * A milestone is satisfied by the *nth* piece of evidence of its type, where n
 * is its position among same-type milestones across the cycle. So the second
 * "practice" milestone needs a second take, not the same one counted twice —
 * the bug that would otherwise let one recording complete a whole week.
 */
function indexAmongType(cycleMilestones: Milestone[], milestone: Milestone): number {
  return cycleMilestones
    .filter((item) => item.type === milestone.type)
    .sort((a, b) => a.week - b.week || a.order - b.order)
    .findIndex((item) => item.id === milestone.id);
}

interface Evidence { count: number; label: (nth: number) => string }

function gather(state: CompassState, type: MilestoneType): Evidence {
  const pieces = state.pieces;
  switch (type) {
    case "capture": {
      const solid = state.ideas.filter((idea) => idea.substance >= SUBSTANCE_FLOOR);
      return { count: solid.length, label: (n) => `“${solid[n]?.title ?? ""}” in your Vault` };
    }
    case "develop": {
      const developed = state.ideas.filter((idea) => idea.chosenAngle !== null);
      return { count: developed.length, label: (n) => `Angle chosen for “${developed[n]?.title ?? ""}”` };
    }
    case "plan":
      return { count: pieces.length, label: (n) => `“${pieces[n]?.title ?? ""}” is in production` };
    case "research": {
      const notes = state.ideas.filter((idea) => idea.source === "pulse" || idea.kind === "Question");
      return { count: notes.length, label: (n) => `“${notes[n]?.title ?? ""}” captured from your audience` };
    }
    case "practice":
      return {
        count: state.practice.length,
        label: (n) => `Take ${n + 1} scored ${state.practice[state.practice.length - 1 - n]?.overall ?? 0}`,
      };
    case "draft": {
      const drafted = pieces.filter((piece) => piece.draft.trim().split(/\s+/).length >= 40);
      return { count: drafted.length, label: (n) => `Script written for “${drafted[n]?.title ?? ""}”` };
    }
    case "review": {
      const checked = pieces.filter((piece) => piece.check);
      return { count: checked.length, label: (n) => `“${checked[n]?.title ?? ""}” scored ${checked[n]?.check?.overall ?? 0}/100` };
    }
    case "publish": {
      const published = pieces.filter((piece) => piece.publishedAt);
      return { count: published.length, label: (n) => `“${published[n]?.title ?? ""}” published` };
    }
    case "reflect":
      return { count: state.reflections.length, label: (n) => `“${state.reflections[n]?.prompt ?? ""}” answered` };
    default:
      return { count: 0, label: () => "" };
  }
}

/**
 * The full picture for every milestone, in cycle order.
 *
 * Weeks unlock sequentially by *work*, not by date: finish week 1 and week 2
 * opens, whether that takes three days or three weeks. Deliberately not
 * date-gated — telling a creator who is ahead to come back on Tuesday is the
 * app being precious, and the cycle review reports their real pace anyway.
 */
export function milestoneStates(state: CompassState): MilestoneState[] {
  const cycle = state.cycle;
  if (!cycle) return [];

  const deferred = new Set(state.deferredMilestoneIds ?? []);
  const ordered = cycle.milestones.filter((item) => !deferred.has(item.id)).sort((a, b) => a.week - b.week || a.order - b.order);
  const evidence = new Map<MilestoneType, Evidence>();
  const results: MilestoneState[] = [];

  let previousWeeksDone = true;
  let currentWeek = ordered[0]?.week ?? 1;
  let weekBlocked = false;

  for (const milestone of ordered) {
    if (milestone.week !== currentWeek) {
      previousWeeksDone = previousWeeksDone && !weekBlocked;
      currentWeek = milestone.week;
      weekBlocked = false;
    }
    if (!evidence.has(milestone.type)) evidence.set(milestone.type, gather(state, milestone.type));
    const found = evidence.get(milestone.type)!;
    const nth = indexAmongType(cycle.milestones, milestone);
    const done = found.count > nth;
    const weekOpen = previousWeeksDone;

    results.push({
      milestone,
      done,
      available: weekOpen && !done,
      locked: !weekOpen,
      evidence: done ? found.label(nth) : null,
      progress: done ? 1 : Math.min(0.99, found.count / Math.max(1, nth + 1)),
      route: ROUTE[milestone.type],
      actionLabel: ACTION[milestone.type],
    });

    if (!done && milestone.required) weekBlocked = true;
  }

  return results;
}

export function weekProgress(states: MilestoneState[], week: number) {
  const inWeek = states.filter((item) => item.milestone.week === week);
  const required = inWeek.filter((item) => item.milestone.required);
  return {
    all: inWeek,
    done: inWeek.filter((item) => item.done).length,
    total: inWeek.length,
    complete: required.length > 0 && required.every((item) => item.done),
    unlocked: inWeek.some((item) => !item.locked),
    minutes: inWeek.filter((item) => !item.done).reduce((sum, item) => sum + item.milestone.minutes, 0),
  };
}

/** The single next thing to do, so every screen agrees on what that is. */
export function nextMilestone(states: MilestoneState[]): MilestoneState | null {
  return states.find((item) => item.available && item.milestone.required)
    ?? states.find((item) => item.available)
    ?? null;
}

export function cycleComplete(states: MilestoneState[]): boolean {
  const required = states.filter((item) => item.milestone.required);
  return required.length > 0 && required.every((item) => item.done);
}
