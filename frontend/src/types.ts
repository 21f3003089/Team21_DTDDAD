/**
 * The whole domain, in one file.
 *
 * The central change from the earlier build: **a roadmap and a project are the
 * same thing**. There used to be a four-week roadmap of milestones and a
 * separate list of production projects, and nobody could say how they related —
 * including us. Now there is one `Cycle`: four weeks of typed `Milestone`s, and
 * the production work *is* the milestones. A "project" is just the slice of a
 * cycle that produces one publishable piece.
 *
 * The second change: **milestones are never ticked by hand**. Each one names
 * the evidence that completes it, and completion is computed from the store. An
 * "capture an idea" milestone is done when an idea exists — not when someone
 * says so. See `completion.ts`.
 */

export type ThemeId = string;
export type Platform = "Instagram" | "YouTube";
export type PlatformStrategy = "Instagram-first" | "YouTube-first" | "Adapt for both";

export interface Theme {
  id: ThemeId;
  label: string;
  blurb: string;
  examples: string[];
  goals: Record<Platform, string[]>;
  /** Seeds the local generators so content reads like this theme, not generic. */
  vocabulary: { subject: string; audience: string; painPoint: string; win: string };
}

export interface Profile {
  theme: ThemeId;
  /** Optional free-text specificity, e.g. "for first-time earners". */
  nicheDetail: string;
  /** Composed from theme + detail, e.g. "Gaming — for weekend players". */
  niche: string;
  level: "Just starting" | "Posted a few times" | "Posting on and off";
  platform: Platform;
  /** All publishing destinations. `platform` remains the primary plan format. */
  platforms?: Platform[];
  platformStrategy?: PlatformStrategy;
  goal: string;
  hoursPerWeek: number;
  /** Optional per-creation-day availability, in hours. */
  hoursByDay?: Record<string, number>;
  days: string[];
  confidence: "Nervous, but ready" | "Unsure where to start" | "Comfortable, need consistency";
  displayName: string;
  createdAt: string;
}

/* ---------------------------------------------------------------- ideas --- */

export type IdeaStatus = "captured" | "developing" | "in-production" | "published" | "parked";
export type IdeaSource = "creator" | "pulse" | "prompt";

export interface IdeaAngle { title: string; format: string; hook: string; why: string; effortMinutes: number }

export interface Idea {
  id: string;
  createdAt: string;
  text: string;
  image: string | null;
  source: IdeaSource;
  status: IdeaStatus;
  /** Filled by the local analyser the moment it is captured. */
  title: string;
  summary: string;
  kind: string;
  themes: string[];
  angles: IdeaAngle[];
  /** The angle the creator chose, if any. */
  chosenAngle: number | null;
  /** The cycle piece this became. */
  pieceId: string | null;
  /** Substance score 0–100, so "a" cannot count as an observation. */
  substance: number;
}

/* -------------------------------------------------------------- the cycle - */

/**
 * What a milestone asks for. The type is not decoration — it decides which
 * surface opens, what evidence completes it, and what the app does next.
 */
export type MilestoneType =
  | "capture" | "develop" | "plan" | "research"
  | "practice" | "draft" | "review" | "publish" | "reflect";

export interface Milestone {
  id: string;
  week: number;
  order: number;
  type: MilestoneType;
  title: string;
  detail: string;
  minutes: number;
  /** Optional milestones enrich a week without blocking it. */
  required: boolean;
  /** The piece this milestone advances, once one exists. */
  pieceId: string | null;
  /** When the creator intends to do it. Advisory — it never gates anything. */
  scheduledFor: string | null;
  scheduledTime: string | null;
}

/** A publishable piece of work: the production half of a cycle. */
export interface Piece {
  id: string;
  cycleId: string;
  week: number;
  title: string;
  format: string;
  hook: string;
  audience: string;
  ideaId: string | null;
  createdAt: string;
  draft: string;
  draftUpdatedAt: string | null;
  check: PrePublishResult | null;
  checkedAt: string | null;
  publishedAt: string | null;
  /** Set when the creator publishes elsewhere and tells us. */
  selfReported: boolean;
  /** The live post, if they pasted the link. Turns a claim into a record. */
  publishedUrl: string | null;
  publishedTitle: string | null;
  publishedThumb: string | null;
  /** Demo engagement generated when the published URL was added. */
  publishedMetrics?: PublishedMetrics | null;
}

export interface PublishedMetrics {
  views: number;
  likes: number;
  comments: number;
  collectedAt: string;
  source: "Prototype demo";
}

export interface CycleWeek { week: number; title: string; outcome: string; focus: string }

export interface Cycle {
  id: string;
  number: number;
  title: string;
  summary: string;
  startedAt: string;
  /** 28 days from the start, precomputed so nothing has to re-derive it. */
  endsAt: string;
  goal: string;
  niche: string;
  platform: Platform;
  weeks: CycleWeek[];
  milestones: Milestone[];
}

export interface ArchivedCycle {
  id: string; number: number; title: string; goal: string; niche: string;
  startedAt: string; endedAt: string;
  milestonesDone: number; milestonesTotal: number; published: number;
  outcome: "completed" | "time ran out" | "ended early";
}

/* ------------------------------------------------------------- practice --- */

/**
 * The delivery dimensions the research called for: pace, clarity, filler words
 * and steadiness on camera. Scored locally so a take returns instantly.
 */
export interface PracticeScores {
  pace: number; clarity: number; energy: number;
  fillers: number; steadiness: number; opening: number;
}

export interface PracticeTake {
  id: string;
  createdAt: string;
  pieceId: string | null;
  seconds: number;
  wordsPerMinute: number;
  fillerCount: number;
  transcript: string;
  scores: PracticeScores;
  overall: number;
  strengths: string[];
  improvements: string[];
  nextPrompt: string;
}

/* ---------------------------------------------------------- pre-publish --- */

export interface CheckDimension { score: number; verdict: string; fix: string | null }
export interface PrePublishResult {
  overall: number;
  ready: boolean;
  hook: CheckDimension;
  clarity: CheckDimension;
  audienceFit: CheckDimension;
  caption: CheckDimension;
  claims: CheckDimension;
  suggestedOpening: string;
  safetyNote: string;
}

/* --------------------------------------------------------------- pulse ---- */

export interface PulseSignal {
  id: string; title: string; kind: string; fit: number;
  why: string; suggestion: string; effortMinutes: number;
}

/* -------------------------------------------------------------- events ---- */

export type EventType =
  | "profile_created" | "cycle_started" | "cycle_ended"
  | "idea_captured" | "idea_developed" | "idea_parked"
  | "piece_created" | "draft_saved" | "practice_recorded"
  | "check_run" | "piece_published" | "reflection_written"
  | "milestone_scheduled" | "recovery_accepted" | "day_excused" | "reward_redeemed";

export interface DomainEvent {
  id: string;
  type: EventType;
  at: string;
  label: string;
  /** Free-form detail, kept so the log can answer questions we have not asked yet. */
  meta: Record<string, string | number | boolean | null>;
}

export interface Reflection { id: string; createdAt: string; week: number; prompt: string; body: string }

/* --------------------------------------------------------------- store ---- */

export interface CompassState {
  version: number;
  profile: Profile | null;
  cycle: Cycle | null;
  pastCycles: ArchivedCycle[];
  ideas: Idea[];
  pieces: Piece[];
  practice: PracticeTake[];
  reflections: Reflection[];
  events: DomainEvent[];
  /** Days a recovery plan forgave, so a gap does not break the rhythm. */
  excusedDays: string[];
  /** Optional work deliberately removed by a lighter plan. */
  deferredMilestoneIds?: string[];
  /** Signals already saved to the Vault, so the same one is never offered twice. */
  savedSignals: string[];
  onboardedAt: string | null;
}
