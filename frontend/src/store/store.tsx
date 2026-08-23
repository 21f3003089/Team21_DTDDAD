import { createContext, useCallback, useContext, useEffect, useMemo, useReducer } from "react";
import type { ReactNode } from "react";
import { analyseIdea } from "../data/analyse";
import { buildCycle, CYCLE_DAYS, scheduleMilestones } from "../data/buildCycle";
import { runCheck } from "../data/check";
import { newId } from "../data/ids";
import { scoreTake } from "../data/practice";
import type {
  ArchivedCycle, CompassState, DomainEvent, EventType, Idea, IdeaAngle,
  Piece, PracticeTake, Profile, PublishedMetrics, PulseSignal,
} from "../types";
import { milestoneStates, cycleComplete } from "./completion";

/**
 * The whole application state, in one reducer, persisted to localStorage.
 *
 * There is no server. That is a deliberate choice for a prototype, but it comes
 * with one obligation: state must survive a refresh. The product's entire claim
 * is a four-week cycle that *accumulates*, so a reviewer hitting reload and
 * landing back at onboarding would destroy the only thing worth demonstrating.
 *
 * Every mutation appends a `DomainEvent`. Coins, streak, badges and the activity
 * chart are then derived from that log rather than tracked alongside it, which
 * is why they can never disagree with each other — see `rewards.ts`.
 */

const STORAGE_KEY = "creator-compass:state";
const VERSION = 1;

export const emptyState: CompassState = {
  version: VERSION,
  profile: null,
  cycle: null,
  pastCycles: [],
  ideas: [],
  pieces: [],
  practice: [],
  reflections: [],
  events: [],
  excusedDays: [],
  deferredMilestoneIds: [],
  savedSignals: [],
  onboardedAt: null,
};

type Action =
  | { type: "hydrate"; state: CompassState }
  | { type: "reset" }
  | { type: "onboard"; profile: Profile }
  | { type: "updateProfile"; patch: Partial<Profile> }
  | { type: "startCycle"; goal?: string; days?: string[]; hoursByDay?: Record<string, number> }
  | { type: "captureIdea"; text: string; image: string | null; source?: Idea["source"] }
  | { type: "chooseAngle"; ideaId: string; angleIndex: number }
  | { type: "parkIdea"; ideaId: string }
  | { type: "reopenIdea"; ideaId: string }
  | { type: "saveDraft"; pieceId: string; draft: string }
  | { type: "runCheck"; pieceId: string }
  | { type: "publish"; pieceId: string; selfReported?: boolean; url?: string | null; title?: string | null; thumb?: string | null; metrics?: PublishedMetrics | null }
  | { type: "unpublish"; pieceId: string }
  | { type: "recordTake"; seconds: number; pieceId: string | null }
  | { type: "writeReflection"; week: number; prompt: string; body: string }
  | { type: "applySchedule"; changes: Array<{ milestoneId: string; date: string | null }>; deferredIds?: string[]; recoveredDates?: string[] }
  | { type: "saveSignal"; signal: PulseSignal }
  | { type: "redeemReward"; rewardId: string; rewardName: string; cost: number }
  | { type: "rebuildSchedule" }
  | { type: "unscheduleOptional" }
  | { type: "loadDemo"; state: CompassState };

function log(state: CompassState, type: EventType, label: string, meta: DomainEvent["meta"] = {}): DomainEvent[] {
  return [...state.events, { id: newId("event"), type, at: new Date().toISOString(), label, meta }];
}

/**
 * Attach a new piece to the earliest production milestone that has none.
 *
 * This is what makes "roadmap" and "project" the same object. Choosing an angle
 * does not create a free-floating project; it fills in the next draft/publish
 * slot the cycle already planned for.
 */
function claimMilestones(state: CompassState, pieceId: string): CompassState {
  if (!state.cycle) return state;
  const claimTypes = new Set(["draft", "review", "publish"]);
  const taken = new Set(state.cycle.milestones.filter((m) => m.pieceId).map((m) => m.id));
  const ordered = [...state.cycle.milestones].sort((a, b) => a.week - b.week || a.order - b.order);

  // One contiguous run of draft → review → publish belongs to one piece.
  const claimed = new Set<string>();
  for (const milestone of ordered) {
    if (!claimTypes.has(milestone.type) || taken.has(milestone.id)) continue;
    if (claimed.size && milestone.week > ordered.find((m) => m.id === [...claimed][0])!.week + 1) break;
    claimed.add(milestone.id);
    if (milestone.type === "publish") break;
  }

  return {
    ...state,
    cycle: {
      ...state.cycle,
      milestones: state.cycle.milestones.map((milestone) =>
        claimed.has(milestone.id) ? { ...milestone, pieceId } : milestone,
      ),
    },
  };
}

function archive(state: CompassState): ArchivedCycle | null {
  if (!state.cycle) return null;
  const states = milestoneStates(state);
  const required = states.filter((item) => item.milestone.required);
  const done = required.filter((item) => item.done).length;
  const timeUp = Date.now() >= new Date(state.cycle.endsAt).getTime();
  return {
    id: state.cycle.id,
    number: state.cycle.number,
    title: state.cycle.title,
    goal: state.cycle.goal,
    niche: state.cycle.niche,
    startedAt: state.cycle.startedAt,
    endedAt: new Date().toISOString(),
    milestonesDone: done,
    milestonesTotal: required.length,
    published: state.pieces.filter((piece) => piece.publishedAt).length,
    outcome: cycleComplete(states) ? "completed" : timeUp ? "time ran out" : "ended early",
  };
}

function reducer(state: CompassState, action: Action): CompassState {
  switch (action.type) {
    case "hydrate":
    case "loadDemo":
      return action.state;

    case "reset":
      return { ...emptyState };

    case "onboard": {
      const next: CompassState = {
        ...state,
        profile: action.profile,
        cycle: buildCycle(action.profile, 1),
        onboardedAt: new Date().toISOString(),
      };
      const withProfile = { ...next, events: log(next, "profile_created", "Creator profile completed") };
      return {
        ...withProfile,
        events: log(withProfile, "cycle_started", `Started cycle 1: ${action.profile.niche}`, { cycle: 1 }),
      };
    }

    case "updateProfile": {
      if (!state.profile) return state;
      return { ...state, profile: { ...state.profile, ...action.patch } };
    }

    case "startCycle": {
      if (!state.profile) return state;
      const profile: Profile = {
        ...state.profile,
        goal: action.goal ?? state.profile.goal,
        days: action.days ?? state.profile.days,
        hoursByDay: action.hoursByDay ?? state.profile.hoursByDay,
        hoursPerWeek: action.hoursByDay
          ? Object.values(action.hoursByDay).reduce((sum, hours) => sum + hours, 0)
          : state.profile.hoursPerWeek,
      };
      const archived = archive(state);
      const number = (state.cycle?.number ?? 0) + 1;
      const next: CompassState = {
        ...state,
        profile,
        pastCycles: archived ? [...state.pastCycles, archived] : state.pastCycles,
        cycle: buildCycle(profile, number),
        deferredMilestoneIds: [],
        // Work is history, not clutter — pieces and ideas survive the boundary.
        pieces: state.pieces,
      };
      return { ...next, events: log(next, "cycle_started", `Started cycle ${number}: ${profile.niche}`, { cycle: number }) };
    }

    case "captureIdea": {
      if (!state.profile) return state;
      const analysis = analyseIdea(action.text, action.image, state.profile, action.source ?? "creator");
      const idea: Idea = {
        ...analysis,
        id: newId("idea"),
        createdAt: new Date().toISOString(),
        status: "captured",
        chosenAngle: null,
        pieceId: null,
      };
      const next = { ...state, ideas: [idea, ...state.ideas] };
      return { ...next, events: log(next, "idea_captured", `Captured “${idea.title}”`, { ideaId: idea.id }) };
    }

    case "chooseAngle": {
      const idea = state.ideas.find((item) => item.id === action.ideaId);
      if (!idea || !state.cycle) return state;
      const angle: IdeaAngle = idea.angles[action.angleIndex];
      const destinations = state.profile?.platforms ?? (state.profile ? [state.profile.platform] : []);
      const adaptedFormat = state.profile?.platformStrategy === "Adapt for both" && destinations.length > 1
        ? `${angle.format} · adapted for ${destinations.join(" + ")}`
        : angle.format;
      const piece: Piece = {
        id: newId("piece"),
        cycleId: state.cycle.id,
        week: state.cycle.weeks[0].week,
        title: angle.title,
        format: adaptedFormat,
        hook: angle.hook,
        audience: idea.themes[2] ?? "your readers",
        ideaId: idea.id,
        createdAt: new Date().toISOString(),
        draft: "",
        draftUpdatedAt: null,
        check: null,
        checkedAt: null,
        publishedAt: null,
        selfReported: false,
        publishedUrl: null,
        publishedTitle: null,
        publishedThumb: null,
        publishedMetrics: null,
      };
      const next: CompassState = {
        ...state,
        pieces: [...state.pieces, piece],
        ideas: state.ideas.map((item) =>
          item.id === idea.id
            ? { ...item, chosenAngle: action.angleIndex, pieceId: piece.id, status: "in-production" }
            : item,
        ),
      };
      const claimed = claimMilestones(next, piece.id);
      return {
        ...claimed,
        events: log(claimed, "idea_developed", `Chose “${angle.title}”`, { ideaId: idea.id, pieceId: piece.id }),
      };
    }

    case "parkIdea":
      return {
        ...state,
        ideas: state.ideas.map((item) => (item.id === action.ideaId ? { ...item, status: "parked" } : item)),
      };

    case "reopenIdea":
      return {
        ...state,
        ideas: state.ideas.map((item) => (item.id === action.ideaId ? { ...item, status: "captured" } : item)),
      };

    case "saveDraft": {
      const existing = state.pieces.find((piece) => piece.id === action.pieceId);
      if (!existing) return state;
      const wasSubstantial = existing.draft.trim().split(/\s+/).filter(Boolean).length >= 40;
      const nowSubstantial = action.draft.trim().split(/\s+/).filter(Boolean).length >= 40;
      const next: CompassState = {
        ...state,
        pieces: state.pieces.map((piece) =>
          piece.id === action.pieceId
            ? { ...piece, draft: action.draft, draftUpdatedAt: new Date().toISOString(), check: null, checkedAt: null }
            : piece,
        ),
      };
      // Only the first time it becomes a real draft earns the coins, so typing
      // one more word cannot farm the reward.
      if (wasSubstantial || !nowSubstantial) return next;
      return { ...next, events: log(next, "draft_saved", `Drafted “${existing.title}”`, { pieceId: existing.id }) };
    }

    case "runCheck": {
      const piece = state.pieces.find((item) => item.id === action.pieceId);
      if (!piece || !state.profile) return state;
      const result = runCheck(piece.draft, piece, state.profile);
      const next: CompassState = {
        ...state,
        pieces: state.pieces.map((item) =>
          item.id === piece.id ? { ...item, check: result, checkedAt: new Date().toISOString() } : item,
        ),
      };
      return {
        ...next,
        events: log(next, "check_run", `Checked “${piece.title}” — ${result.overall}/100`, { pieceId: piece.id, score: result.overall }),
      };
    }

    case "publish": {
      const piece = state.pieces.find((item) => item.id === action.pieceId);
      if (!piece || piece.publishedAt) return state;
      const next: CompassState = {
        ...state,
        pieces: state.pieces.map((item) =>
          item.id === piece.id
            ? {
                ...item,
                publishedAt: new Date().toISOString(),
                selfReported: Boolean(action.selfReported),
                publishedUrl: action.url ?? null,
                publishedTitle: action.title ?? null,
                publishedThumb: action.thumb ?? null,
                publishedMetrics: action.metrics ?? null,
              }
            : item,
        ),
        ideas: state.ideas.map((idea) => (idea.pieceId === piece.id ? { ...idea, status: "published" } : idea)),
      };
      return { ...next, events: log(next, "piece_published", `Published “${piece.title}”`, { pieceId: piece.id }) };
    }

    case "unpublish":
      return {
        ...state,
        pieces: state.pieces.map((piece) =>
          piece.id === action.pieceId
            ? { ...piece, publishedAt: null, selfReported: false, publishedUrl: null, publishedTitle: null, publishedThumb: null, publishedMetrics: null }
            : piece,
        ),
        ideas: state.ideas.map((idea) =>
          idea.pieceId === action.pieceId ? { ...idea, status: "in-production" } : idea,
        ),
        events: state.events.filter(
          (event) => !(event.type === "piece_published" && event.meta.pieceId === action.pieceId),
        ),
      };

    case "recordTake": {
      if (!state.profile) return state;
      const take: PracticeTake = scoreTake(action.seconds, state.profile, state.practice.length + 1, action.pieceId);
      const next = { ...state, practice: [take, ...state.practice] };
      return { ...next, events: log(next, "practice_recorded", `Practice take scored ${take.overall}`, { takeId: take.id, score: take.overall }) };
    }

    case "writeReflection": {
      const next: CompassState = {
        ...state,
        reflections: [
          { id: newId("reflect"), createdAt: new Date().toISOString(), week: action.week, prompt: action.prompt, body: action.body },
          ...state.reflections,
        ],
      };
      return { ...next, events: log(next, "reflection_written", `Reflected on week ${action.week}`, { week: action.week }) };
    }

    case "applySchedule": {
      if (!state.cycle) return state;
      const dates = new Set([...(state.excusedDays ?? []), ...(action.recoveredDates ?? [])]);
      const deferred = new Set([...(state.deferredMilestoneIds ?? []), ...(action.deferredIds ?? [])]);
      const byId = new Map(action.changes.map((item) => [item.milestoneId, item.date]));
      const next: CompassState = {
        ...state,
        excusedDays: [...dates],
        deferredMilestoneIds: [...deferred],
        cycle: {
          ...state.cycle,
          milestones: state.cycle.milestones.map((milestone) => byId.has(milestone.id)
            ? { ...milestone, scheduledFor: byId.get(milestone.id) ?? null, scheduledTime: null }
            : milestone),
        },
      };
      return action.recoveredDates?.length
        ? { ...next, events: log(next, "recovery_accepted", `Recovered ${action.changes.length} planned tasks`, { dates: action.recoveredDates.join(",") }) }
        : next;
    }

    case "saveSignal": {
      if (!state.profile) return state;
      if (state.savedSignals.includes(action.signal.id)) return state;
      const analysis = analyseIdea(
        `${action.signal.title}. ${action.signal.suggestion}`, null, state.profile, "pulse",
      );
      const idea: Idea = {
        ...analysis,
        id: newId("idea"),
        createdAt: new Date().toISOString(),
        status: "captured",
        chosenAngle: null,
        pieceId: null,
      };
      const next: CompassState = {
        ...state,
        ideas: [idea, ...state.ideas],
        savedSignals: [...state.savedSignals, action.signal.id],
      };
      return { ...next, events: log(next, "idea_captured", `Saved opportunity “${idea.title}”`, { ideaId: idea.id }) };
    }

    case "redeemReward": {
      const next = { ...state };
      return {
        ...next,
        events: log(next, "reward_redeemed", `Redeemed ${action.rewardName}`, {
          rewardId: action.rewardId,
          cost: action.cost,
          code: `CC-${action.rewardId.toUpperCase()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
        }),
      };
    }

    case "rebuildSchedule": {
      if (!state.profile || !state.cycle) return state;
      const done = new Set(milestoneStates(state).filter((item) => item.done).map((item) => item.milestone.id));
      const milestones = state.cycle.milestones.map((milestone) => done.has(milestone.id)
        ? { ...milestone }
        : { ...milestone, scheduledFor: null, scheduledTime: null });
      return {
        ...state,
        cycle: { ...state.cycle, milestones: scheduleMilestones(milestones, state.profile, new Date(state.cycle.startedAt), new Set(state.deferredMilestoneIds ?? [])) },
      };
    }

    case "unscheduleOptional": {
      if (!state.cycle) return state;
      const done = new Set(milestoneStates(state).filter((item) => item.done).map((item) => item.milestone.id));
      const removed = state.cycle.milestones.filter((milestone) => !milestone.required && !done.has(milestone.id)).map((item) => item.id);
      return { ...state, deferredMilestoneIds: [...new Set([...(state.deferredMilestoneIds ?? []), ...removed])], cycle: { ...state.cycle, milestones: state.cycle.milestones.map((milestone) =>
        removed.includes(milestone.id) ? { ...milestone, scheduledFor: null, scheduledTime: null } : milestone) } };
    }

    default:
      return state;
  }
}

function load(): CompassState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyState;
    const parsed = JSON.parse(raw) as CompassState;
    if (parsed.version !== VERSION) return emptyState;
    // Merged over `emptyState` so a key added after this save still exists.
    const migrated = { ...emptyState, ...parsed };
    if (migrated.profile && migrated.cycle) {
      migrated.cycle = {
        ...migrated.cycle,
        milestones: scheduleMilestones(
          migrated.cycle.milestones.map((milestone) => ({ ...milestone })),
          migrated.profile,
          new Date(migrated.cycle.startedAt),
          new Set(migrated.deferredMilestoneIds ?? []),
        ),
      };
    }
    return migrated;
  } catch {
    return emptyState;
  }
}

interface CompassContextValue {
  state: CompassState;
  dispatch: (action: Action) => void;
  cycleDays: number;
}

const CompassContext = createContext<CompassContextValue | null>(null);

export function CompassProvider({ children }: { children: ReactNode }) {
  const [state, rawDispatch] = useReducer(reducer, undefined, load);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  // Another tab making a change should not leave this one showing stale totals.
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY || !event.newValue) return;
      try { rawDispatch({ type: "hydrate", state: JSON.parse(event.newValue) }); } catch { /* keep current */ }
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  const dispatch = useCallback((action: Action) => rawDispatch(action), []);
  const value = useMemo(() => ({ state, dispatch, cycleDays: CYCLE_DAYS }), [state, dispatch]);

  return <CompassContext.Provider value={value}>{children}</CompassContext.Provider>;
}

export function useCompass() {
  const value = useContext(CompassContext);
  if (!value) throw new Error("useCompass must be used inside CompassProvider");
  return value;
}

export type CompassAction = Action;
