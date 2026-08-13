export type IdeaStatus = "active" | "covered" | "archived";
export type ProjectStatus = "active" | "paused" | "archived" | "published";

/** A creator theme from the server catalogue, with goals already rendered. */
export interface Theme {
  id: string;
  label: string;
  examples: string;
  goals: Record<string, string[]>;
}
export interface Profile {
  /** Durable category — what a pivot changes. */
  theme?: string | null;
  /** Optional free-text specificity, e.g. "first-time earners". */
  nicheDetail?: string;
  /** Human-readable combination of the two, used by prompts and the UI. */
  niche: string;
  level: string;
  platform: string;
  goal: string;
  time: string;
  confidence: string;
  days: string[];
}
export type RoadmapActionType = "profile" | "vault" | "ideation" | "research" | "practice" | "create" | "review" | "publish" | "reflect";
export type CompletionMode = "manual" | "product_event";
export type RoadmapTaskStatus = "locked" | "available" | "completed" | "skipped";
export interface RoadmapTask {
  id: string; order: number; title: string; description: string; actionType: RoadmapActionType;
  completionMode: CompletionMode; estimatedMinutes: number; required: boolean;
  status: RoadmapTaskStatus; completedAt: string | null;
  /** "app" observed it, "self" the creator said so, "manual" only they could confirm. */
  completedVia?: "app" | "self" | "manual" | null;
  /** When the creator intends to do this milestone, so it can join the calendar. */
  scheduledFor?: string | null; scheduledTime?: string | null;
}
export interface RoadmapWeek { id: string; week: number; title: string; outcome: string; unlocked: boolean; tasks: RoadmapTask[] }
export interface Roadmap { id: string; title: string; summary: string; createdAt: string; weeks: RoadmapWeek[] }
export interface AuthUser { username: string }
export interface GoalSuggestionSet { suggestions: string[] }
export interface IdeaAnalysis { title: string; summary: string; type: string; themes: string[]; possibleAngles: string[] }
export interface IdeaRecord {
  id: string; createdAt: string; text: string; image?: string | null;
  status: IdeaStatus; source: "creator" | "platform_pulse"; analysis: IdeaAnalysis;
}
export interface PulseSignal { title: string; type: string; fit: number; why: string; recommendation: string }
export interface PlatformPulse { disclaimer: string; signals: PulseSignal[] }
export interface Direction { title: string; format: string; audience: string; rationale: string; hook: string }
export interface PlanTask {
  id: string; title: string; minutes: number; day: string; type: string; done: boolean;
  scheduledDate: string | null; scheduledTime: string | null;
  /** Size before "make it lighter" shrank it, so the original scope can be restored. */
  originalMinutes?: number | null;
  completedAt?: string | null;
}
export interface Project {
  id: string; title: string; totalMinutes: number; direction: Direction; createdAt: string;
  status: ProjectStatus; publishTarget: string | null; tasks: PlanTask[];
  /** The Vault idea this grew from. Null on projects made before the link existed. */
  sourceIdeaId?: string | null;
  /** Persisted so leaving the Planner no longer throws the draft away. */
  draft?: string; draftUpdatedAt?: string | null;
  lastCheck?: PrePublishResult | null; lastCheckAt?: string | null;
  publishedAt?: string | null;
}
export interface CoinEntry { label: string; amount: number; type: string; at?: string }
export interface Rewards {
  coins: number; streak: number; badges: string[]; coinHistory: CoinEntry[];
  /** Days a recovery plan forgave, so a gap does not reset the rhythm. */
  excusedDays?: string[];
}
export interface DomainEvent { id: string; type: string; at: string; payload: Record<string, unknown> }

/**
 * One shape for every piece of dated work, whatever store it lives in.
 * The calendar renders this projection rather than deriving its own view of
 * projects, so roadmap milestones and production blocks can share a surface
 * without either becoming a copy of the other.
 */
export interface ScheduledItem {
  id: string;
  sourceType: "roadmap_task" | "project_task";
  sourceId: string;
  title: string;
  projectId: string | null;
  projectTitle: string;
  actionType: string;
  scheduledDate: string | null;
  scheduledTime: string | null;
  durationMinutes: number;
  status: string;
  color: string;
}

/** The single next thing to do, resolved server-side so every screen agrees. */
export interface NextAction {
  sourceType: string;
  sourceId: string | null;
  title: string;
  detail: string;
  reason: string;
  route: string;
  /** What the button carrying you there should say. */
  actionLabel: string;
  scheduledDate: string | null;
  minutes: number;
}
export interface CoinRule { event: string; label: string; amount: number; icon: string }
export interface ActivityDay { date: string; weekday: string; count: number }
export interface NextBadge { name: string; requirement: string; current?: number; target?: number }
export interface CreatorState {
  profile: Profile | null; roadmap: Roadmap | null; ideas: IdeaRecord[]; projects: Project[];
  practices: PracticeRecord[]; rewards: Rewards; focusProjectId: string | null;
  events: DomainEvent[];
  /** Server-derived, so no screen can invent its own numbers. */
  coinRules: CoinRule[]; activity: ActivityDay[]; totalActions: number; nextBadge: NextBadge | null;
  schedule: ScheduledItem[]; nextAction: NextAction | null;
  themes: Theme[];
  cycle: CycleStatus | null;
  pastCycles: PastCycle[];
  /** Null until the four weeks are over. Non-null means there is an ending to show. */
  cycleReview: CycleReview | null;
  carriedForward: CarriedForward;
  /** What each Vault idea became, keyed by idea id. Derived from the projects. */
  ideaOutcomes: Record<string, IdeaOutcome>;
}

/** The project a Vault idea turned into. */
export interface IdeaOutcome {
  projectId: string; projectTitle: string;
  status: string; publishedAt: string | null; color: string;
}

/** Where the creator is in their four-week cycle. */
export interface CycleStatus {
  startedAt: string; endsAt: string; graceUntil: string;
  /** Direction is freely editable for a short window after it is set. */
  inGrace: boolean;
  /** Past the grace window and still mid-cycle: direction is fixed. */
  directionSettled: boolean;
  complete: boolean;
  /** Every required milestone is done — which can happen before the calendar agrees. */
  roadmapComplete: boolean;
  /** Either ending has arrived: there is a review waiting. */
  needsReview: boolean;
  dayOfCycle: number; daysRemaining: number; cycleDays: number; cycleNumber: number;
  /** Always true — a settled direction is a commitment, never a trap. */
  canStartNew: boolean;
}

/**
 * The closing summary of a four-week cycle.
 *
 * Every figure is something the creator controlled — days worked, milestones
 * finished, drafts checked, pieces published. There is deliberately no reach
 * or follower number here.
 */
export interface CycleReview {
  cycleNumber: number;
  /** "finished" — all four weeks done. "time-up" — the calendar ran out first. */
  reason: "finished" | "time-up";
  title: string; goal: string; niche: string; platform: string;
  startedAt: string; endsAt: string; dayOfCycle: number;
  milestones: { done: number; total: number };
  weeks: { done: number; total: number };
  published: number;
  ideas: number;
  practices: { count: number; bestScore: number | null };
  checks: { count: number; bestScore: number | null };
  days: { worked: number; planned: number };
  coins: number;
  badges: string[];
  /** Scaled from what actually shipped, and editable. A starting point, not a verdict. */
  suggestedGoal: string;
}

/** What survives into the next cycle, counted so the promise is checkable. */
export interface CarriedForward {
  coins: number; streak: number; badges: number; ideas: number; published: number;
}
export interface PastCycle {
  id: string; title: string; niche: string; platform: string; goal: string;
  startedAt: string; endedAt: string;
  weeksCompleted: number; published: number; outcome: string;
}

/** Server-computed advice for moving one block. No AI, so it arrives instantly. */
export interface PlannerCheck { tone: "ok" | "caution"; message: string }
export interface SuggestedSlot {
  date: string; time: string; label: string;
  /** One check sentence per available size, keyed by minutes as a string. */
  checks: Record<string, PlannerCheck>;
}
export interface SizeOption { minutes: number; label: string; detail: string; lighter: boolean }
export interface RescheduleOptions {
  task: PlanTask; projectTitle: string; publishTarget: string | null;
  sizes: SizeOption[]; slots: SuggestedSlot[];
}
export interface MissedBlock {
  projectId: string; projectTitle: string; taskId: string; title: string;
  minutes: number; type: string; scheduledDate: string; daysLate: number;
}
export interface RecoveryBlock {
  projectId: string; taskId: string; title: string;
  originalMinutes: number; minutes: number; scheduledDate: string; scheduledTime: string;
}
export interface RecoveryPlan {
  id: string; day: string; dayLabel: string; blocks: RecoveryBlock[];
  totalMinutes: number; originalTotalMinutes: number; missedCount: number;
  excusedDays: string[]; streakPreserved: boolean;
  headline?: string; rationale?: string;
  /** "ai" or "template" — shown rather than hidden when the model is unavailable. */
  copySource?: "ai" | "template";
}
export interface RecoveryStatus {
  missed: MissedBlock[]; plan: RecoveryPlan | null; streak: number; alreadyAccepted: boolean;
}

/**
 * The shape every mutation returns. One envelope instead of eight bespoke
 * response bodies, so there is a single thing to keep in sync between
 * `models.py` and this file — and one place that folds a result into state.
 */
export interface MutationEnvelope {
  rewards?: Rewards;
  /** Derived values travel with every mutation so no screen goes stale. */
  schedule?: ScheduledItem[];
  nextAction?: NextAction | null;
  activity?: ActivityDay[];
  totalActions?: number;
  nextBadge?: NextBadge | null;
  roadmap?: Roadmap | null;
  roadmapTaskCompleted?: string[];
  /** A single changed project, merged by id. */
  project?: Project;
  /** The whole list, when one change touched several (accepting a recovery plan). */
  projects?: Project[];
  focusProjectId?: string | null;
  /** Ticking the last milestone ends the cycle, so both travel with the mutation. */
  cycle?: CycleStatus | null;
  cycleReview?: CycleReview | null;
  carriedForward?: CarriedForward;
  ideaOutcomes?: Record<string, IdeaOutcome>;
  pastCycles?: PastCycle[];
  profile?: Profile | null;
}
export interface Connection { ok: boolean; liveAI: boolean }
export interface PracticeFeedback { score: number; transcript: string; strengths: string[]; improvements: string[]; nextTakePrompt: string }
export interface PracticeRecord { id: string; createdAt: string; feedback: PracticeFeedback }
export interface CheckItem { score: number; feedback: string }
export interface PrePublishResult {
  score: number; ready: boolean; checks: Record<"hook" | "clarity" | "audienceFit" | "caption", CheckItem>;
  suggestedRevision: string; safetyNote: string;
}
