import type {
  Connection, CreatorState, Direction, IdeaRecord, IdeaStatus, PlatformPulse,
   AuthUser, GoalSuggestionSet, PracticeRecord, PrePublishResult, Profile, Project, PulseSignal, Rewards, Roadmap, TaskChatMessage,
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

export const api = {
  me: () => request<AuthUser>("/auth/me"),
  login: (username: string, password: string) =>
    request<AuthUser>("/auth/login", { method: "POST", body: { username, password } }),
  register: (username: string, password: string) =>
    request<AuthUser>("/auth/register", { method: "POST", body: { username, password } }),
  logout: () => request<void>("/auth/logout", { method: "POST" }),
  state: () => request<CreatorState>("/state"),
  health: () => request<Connection>("/health"),
  saveProfile: (profile: Profile) => request<{profile: Profile; roadmap: Roadmap}>("/profile", { method: "PUT", body: profile }),
  goalSuggestions: (profile: Pick<Profile, "niche" | "level" | "platform" | "time">) =>
    request<GoalSuggestionSet>("/onboarding/goal-suggestions", { method: "POST", body: profile }),
  updateRoadmapTask: (taskId: string, completed: boolean) =>
    request<Roadmap>(`/roadmap/tasks/${taskId}`, { method: "PATCH", body: { completed } }),
  editRoadmapTask: (taskId: string, input: { title: string; description: string; estimatedMinutes: number }) =>
    request<Roadmap>(`/roadmap/tasks/${taskId}/details`, { method: "PATCH", body: input }),
  taskChatHistory: (taskId: string) => request<{messages: TaskChatMessage[]}>(`/roadmap/tasks/${taskId}/chat`),
  sendTaskChat: (taskId: string, input: { text: string; attachment?: {data: string} | null; attachmentName?: string | null }) =>
    request<{message: TaskChatMessage}>(`/roadmap/tasks/${taskId}/chat`, { method: "POST", body: input }),
  saveIdea: (input: {text: string; media: {data: string} | null}) => request<IdeaRecord>("/ideas", { method: "POST", body: input }),
  updateIdea: (ideaId: string, status: IdeaStatus) => request<IdeaRecord>(`/ideas/${ideaId}`, { method: "PATCH", body: { status } }),
  pulse: () => request<PlatformPulse>("/pulse", { method: "POST" }),
  saveOpportunity: (signal: PulseSignal) => request<IdeaRecord>("/opportunities/save", { method: "POST", body: { signal } }),
  directions: (input: {idea: IdeaRecord; signal?: PulseSignal | null}) => request<{directions: Direction[]}>("/content/generate", { method: "POST", body: input }),
  createPlan: (direction: Direction) => request<Project>("/plans", { method: "POST", body: { direction } }),
  updateTask: (projectId: string, taskId: string, done: boolean) =>
    request<{project: Project; rewards: Rewards}>(`/projects/${projectId}/tasks/${taskId}`, { method: "PATCH", body: { done } }),
  rescheduleTask: (projectId: string, taskId: string, input: {day: string; minutes: number}) =>
    request<{project: Project}>(`/projects/${projectId}/tasks/${taskId}/schedule`, { method: "PATCH", body: input }),
  updateProject: (projectId: string, patch: {status?: string; focused?: boolean}) =>
    request<{project: Project; focusProjectId: string | null}>(`/projects/${projectId}`, { method: "PATCH", body: patch }),
  practice: (data: string) => request<PracticeRecord>("/practice", { method: "POST", body: { media: { data } } }),
  prepublish: (text: string, direction: Direction) =>
    request<PrePublishResult>("/prepublish", { method: "POST", body: { text, direction } }),
  publish: (projectId: string) =>
    request<{rewards: Rewards}>("/actions", { method: "POST", body: { type: "published", project_id: projectId } }),
};
