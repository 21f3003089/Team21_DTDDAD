export type View = "welcome" | "onboarding" | "home" | "roadmap" | "ideas" | "planner" | "progress" | "practice" | "feedback" | "prepublish" | "recovery" | "reschedule" | "lighterplan" | "published" | "pulse" | "direction";
export type IdeaStatus = "active" | "covered" | "archived";
export type ProjectStatus = "active" | "paused" | "archived";

export interface Profile {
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
}
export interface TaskChatMessage { id: number; role: "user" | "assistant"; text: string; attachmentName?: string | null; attachmentMime?: string | null; createdAt: string }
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
export interface PlanTask { id: string; title: string; minutes: number; day: string; type: string; done: boolean }
export interface Project {
  id: string; title: string; totalMinutes: number; direction: Direction; createdAt: string;
  status: ProjectStatus; tasks: PlanTask[];
}
export interface CoinEntry { label: string; amount: number; type: string; at?: string }
export interface Rewards { coins: number; streak: number; badges: string[]; coinHistory: CoinEntry[] }
export interface CreatorState {
  profile: Profile | null; roadmap: Roadmap | null; ideas: IdeaRecord[]; projects: Project[];
  practices: PracticeRecord[]; rewards: Rewards; focusProjectId: string | null;
}
export interface Connection { ok: boolean; liveAI: boolean }
export interface PracticeFeedback { score: number; transcript: string; strengths: string[]; improvements: string[]; nextTakePrompt: string }
export interface PracticeRecord { id: string; createdAt: string; feedback: PracticeFeedback }
export interface CheckItem { score: number; feedback: string }
export interface PrePublishResult {
  score: number; ready: boolean; checks: Record<"hook" | "clarity" | "audienceFit" | "caption", CheckItem>;
  suggestedRevision: string; safetyNote: string;
}
