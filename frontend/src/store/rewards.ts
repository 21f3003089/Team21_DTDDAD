import type { CompassState, DomainEvent, EventType } from "../types";

/**
 * Coins, streak and badges — all *derived* from the event log, never stored.
 *
 * The rule that matters: nothing here is ever incremented. An earlier build did
 * `coins + 40` in three different screens and they disagreed with each other
 * within a session. Every number below is a pure function of the log, so
 * undoing an action takes its reward back automatically and no two surfaces can
 * ever show different totals.
 */

export const COIN_RULES: { event: EventType; label: string; amount: number; icon: string }[] = [
  { event: "idea_captured", label: "Capture an idea worth using", amount: 10, icon: "idea" },
  { event: "idea_developed", label: "Choose an angle to make", amount: 10, icon: "angle" },
  { event: "draft_saved", label: "Write a real draft", amount: 20, icon: "draft" },
  { event: "practice_recorded", label: "Finish a private practice take", amount: 15, icon: "practice" },
  { event: "check_run", label: "Check a draft before publishing", amount: 15, icon: "check" },
  { event: "piece_published", label: "Publish a piece", amount: 40, icon: "publish" },
  { event: "reflection_written", label: "Write an honest reflection", amount: 15, icon: "reflect" },
  { event: "recovery_accepted", label: "Take a lighter comeback plan", amount: 20, icon: "recovery" },
  { event: "profile_created", label: "Set up your creator profile", amount: 20, icon: "profile" },
];

const COIN_VALUE = new Map<string, number>(COIN_RULES.map((rule) => [rule.event, rule.amount]));

/** Events that mean "this creator did something today". */
const ACTIVITY: EventType[] = [
  "idea_captured", "idea_developed", "draft_saved", "practice_recorded",
  "check_run", "piece_published", "reflection_written",
];

export function coins(state: CompassState): number {
  return state.events.reduce((total, event) =>
    total + (COIN_VALUE.get(event.type) ?? 0) - (event.type === "reward_redeemed" ? Number(event.meta.cost ?? 0) : 0), 0);
}

export interface Reward { id: string; brand: string; title: string; cost: number; category: string; color: string }
export const REWARD_CATALOG: Reward[] = [
  { id: "amazon-250", brand: "Amazon", title: "₹250 shopping voucher", cost: 120, category: "Shopping", color: "#ff9900" },
  { id: "flipkart-250", brand: "Flipkart", title: "₹250 shopping voucher", cost: 120, category: "Shopping", color: "#2874f0" },
  { id: "youtube-premium", brand: "YouTube", title: "1 month Premium", cost: 160, category: "Creator tools", color: "#ff0033" },
  { id: "canva-pro", brand: "Canva", title: "1 month Canva Pro", cost: 180, category: "Creator tools", color: "#7d2ae8" },
  { id: "xbox-500", brand: "Xbox", title: "₹500 gift card", cost: 220, category: "Gaming", color: "#107c10" },
  { id: "swiggy-250", brand: "Swiggy", title: "₹250 food voucher", cost: 120, category: "Everyday", color: "#fc8019" },
];

export const dayOf = (iso: string) => iso.slice(0, 10);
export const today = () => new Date().toISOString().slice(0, 10);

export function activeDays(state: CompassState): Set<string> {
  return new Set(
    state.events.filter((event) => ACTIVITY.includes(event.type)).map((event) => dayOf(event.at)),
  );
}

/**
 * Consecutive days worked, counting backwards.
 *
 * Excused days count as worked. Recovery Mode's whole promise is that a
 * forgiven gap does not cost the rhythm, and a streak that broke anyway would
 * make that promise a lie.
 */
export function streak(state: CompassState): number {
  const counted = new Set([...activeDays(state), ...state.excusedDays]);
  const cursor = new Date();
  // Today not being worked yet is not a broken streak — it is still today.
  if (!counted.has(cursor.toISOString().slice(0, 10))) cursor.setDate(cursor.getDate() - 1);

  let total = 0;
  while (counted.has(cursor.toISOString().slice(0, 10))) {
    total += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return total;
}

export interface Badge { name: string; blurb: string; icon: string }

const LADDER: { badge: Badge; earned: (state: CompassState) => boolean; progress?: (state: CompassState) => [number, number] }[] = [
  {
    badge: { name: "First Capture", blurb: "You put something in the Vault", icon: "idea" },
    earned: (state) => state.events.some((event) => event.type === "idea_captured"),
  },
  {
    badge: { name: "First Publish", blurb: "You put work into the world", icon: "publish" },
    earned: (state) => state.events.some((event) => event.type === "piece_published"),
  },
  {
    badge: { name: "Took the Mic", blurb: "Three private practice takes", icon: "practice" },
    earned: (state) => state.practice.length >= 3,
    progress: (state) => [Math.min(3, state.practice.length), 3],
  },
  {
    badge: { name: "Week in Motion", blurb: "A full week of the cycle finished", icon: "week" },
    earned: (state) => state.events.some((event) => event.type === "reflection_written"),
  },
  {
    badge: { name: "Creator in Motion", blurb: "200 coins earned", icon: "coin" },
    earned: (state) => coins(state) >= 200,
    progress: (state) => [Math.min(200, coins(state)), 200],
  },
  {
    badge: { name: "Three Out", blurb: "Three pieces published", icon: "publish" },
    earned: (state) => state.pieces.filter((piece) => piece.publishedAt).length >= 3,
    progress: (state) => [Math.min(3, state.pieces.filter((piece) => piece.publishedAt).length), 3],
  },
  {
    badge: { name: "Four Weeks Strong", blurb: "A whole cycle, start to finish", icon: "cycle" },
    earned: (state) => state.pastCycles.some((cycle) => cycle.outcome === "completed"),
  },
];

export function badges(state: CompassState): Badge[] {
  return LADDER.filter((rung) => rung.earned(state)).map((rung) => rung.badge);
}

export function nextBadge(state: CompassState) {
  const rung = LADDER.find((item) => !item.earned(state));
  if (!rung) return null;
  const [current, target] = rung.progress?.(state) ?? [0, 0];
  return { ...rung.badge, current, target };
}

/** Seven days of activity counts, oldest first, for the Progress chart. */
export function weeklyActivity(state: CompassState) {
  const counts = new Map<string, number>();
  state.events
    .filter((event) => ACTIVITY.includes(event.type))
    .forEach((event) => counts.set(dayOf(event.at), (counts.get(dayOf(event.at)) ?? 0) + 1));

  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - (6 - index));
    const iso = date.toISOString().slice(0, 10);
    return {
      date: iso,
      weekday: date.toLocaleDateString(undefined, { weekday: "short" }),
      count: counts.get(iso) ?? 0,
      excused: state.excusedDays.includes(iso),
    };
  });
}

export function totalActions(state: CompassState): number {
  return state.events.filter((event) => ACTIVITY.includes(event.type)).length;
}

/** Recent coin-earning events, newest first, for the Progress ledger. */
export function coinHistory(state: CompassState) {
  return [...state.events]
    .reverse()
    .filter((event) => COIN_VALUE.has(event.type) || event.type === "reward_redeemed")
    .map((event: DomainEvent) => ({
      label: event.label,
      amount: event.type === "reward_redeemed" ? -Number(event.meta.cost ?? 0) : (COIN_VALUE.get(event.type) ?? 0),
      at: event.at,
    }));
}
