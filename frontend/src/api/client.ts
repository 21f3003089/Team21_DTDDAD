import type {
  Connection, CreatorState, Direction, IdeaRecord, IdeaStatus, MutationEnvelope, PlatformPulse,
  AuthUser, GoalSuggestionSet, PracticeRecord, PrePublishResult, Profile, Project, PulseSignal,
  RecoveryPlan, RecoveryStatus, RescheduleOptions, Roadmap,
} from "../types";

interface RequestOptions { method?: string; headers?: Record<string, string>; body?: unknown }
async function request<Response>(path: string, options: RequestOptions = {}): Promise<Response> {
  const response = await fetch(`/api${path}`, {
    method: options.method ?? "GET",
    headers: { "Content-Type": "application/json", ...options.headers },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.detail || payload.error || "Request failed");
  return payload;
}

/** A mutation that also returns the record it created or changed. */
type Envelope<T> = MutationEnvelope & T;

export const api = {
  me: () => request<AuthUser>("/auth/me"),
  login: (username: string, password: string) =>
    request<AuthUser>("/auth/login", { method: "POST", body: { username, password } }),
  logout: () => request<void>("/auth/logout", { method: "POST" }),
  state: () => request<CreatorState>("/state"),
  /** Clears the store back to an empty account. Used by the demo bar. */
  reset: () => request<void>("/reset", { method: "POST" }),
  health: () => request<Connection>("/health"),

  saveProfile: (profile: Profile) =>
    request<Envelope<{ profile: Profile; roadmap: Roadmap }>>("/profile", { method: "PUT", body: profile }),
  goalSuggestions: (profile: Pick<Profile, "niche" | "level" | "platform" | "time">) =>
    request<GoalSuggestionSet>("/onboarding/goal-suggestions", { method: "POST", body: profile }),

  updateProfile: (profile: Profile) =>
    request<Envelope<{ profile: Profile }>>("/profile", { method: "PATCH", body: profile }),
  updateRoadmapTask: (taskId: string, completed: boolean) =>
    request<Envelope<{ roadmap: Roadmap }>>(`/roadmap/tasks/${taskId}`, { method: "PATCH", body: { completed } }),
  /** `next` recalibrates in the same call, so only one roadmap is ever built. */
  startNewCycle: (next?: { goal?: string; days?: string[] }) =>
    request<Envelope<{ roadmap: Roadmap }>>("/cycle/start", { method: "POST", body: next ?? {} }),
  rebuildRoadmap: () => request<Envelope<{ roadmap: Roadmap }>>("/roadmap/rebuild", { method: "POST" }),
  scheduleRoadmapTask: (taskId: string, scheduledFor: string | null, scheduledTime: string | null = null) =>
    request<Envelope<{ roadmap: Roadmap }>>(`/roadmap/tasks/${taskId}/schedule`, { method: "PATCH", body: { scheduledFor, scheduledTime } }),

  saveIdea: (input: { text: string; media: { data: string } | null }) =>
    request<Envelope<{ record: IdeaRecord }>>("/ideas", { method: "POST", body: input }),
  updateIdea: (ideaId: string, status: IdeaStatus) =>
    request<IdeaRecord>(`/ideas/${ideaId}`, { method: "PATCH", body: { status } }),
  pulse: () => request<PlatformPulse>("/pulse", { method: "POST" }),
  saveOpportunity: (signal: PulseSignal) =>
    request<Envelope<{ record: IdeaRecord; duplicate: boolean }>>("/opportunities/save", { method: "POST", body: { signal } }),
  directions: (input: { idea: IdeaRecord; signal?: PulseSignal | null }) =>
    request<{ directions: Direction[] }>("/content/generate", { method: "POST", body: input }),

  /** `sourceIdeaId` is what lets the Vault show what became of the idea. */
  createPlan: (direction: Direction, sourceIdeaId?: string | null) =>
    request<Envelope<{ record: Project }>>("/plans", { method: "POST", body: { direction, sourceIdeaId } }),
  updateTask: (projectId: string, taskId: string, patch: { done?: boolean; scheduledDate?: string | null; scheduledTime?: string | null; minutes?: number }) =>
    request<Envelope<{ project: Project }>>(`/projects/${projectId}/tasks/${taskId}`, { method: "PATCH", body: patch }),
  updateProject: (projectId: string, patch: { status?: string; focused?: boolean; publishTarget?: string | null }) =>
    request<Envelope<{ project: Project }>>(`/projects/${projectId}`, { method: "PATCH", body: patch }),

  rescheduleOptions: (projectId: string, taskId: string) =>
    request<RescheduleOptions>(`/planner/reschedule-options?projectId=${encodeURIComponent(projectId)}&taskId=${encodeURIComponent(taskId)}`),
  recovery: () => request<RecoveryStatus>("/planner/recovery"),
  acceptRecovery: (planId: string) =>
    request<Envelope<{ plan: RecoveryPlan; projects: Project[] }>>("/planner/recovery/accept", { method: "POST", body: { planId } }),

  practice: (data: string, projectId?: string | null) =>
    request<Envelope<{ record: PracticeRecord }>>("/practice", { method: "POST", body: { media: { data }, projectId } }),
  saveDraft: (projectId: string, text: string) =>
    request<Envelope<{ project: Project }>>(`/projects/${projectId}/draft`, { method: "PUT", body: { text } }),
  prepublish: (text: string, direction: Direction | null, projectId?: string | null) =>
    request<Envelope<{ check: PrePublishResult }>>("/prepublish", { method: "POST", body: { text, direction, projectId } }),
  publishProject: (projectId: string, override = false) =>
    request<Envelope<{ project: Project }>>(`/projects/${projectId}/publish`, { method: "POST", body: { override } }),
};
