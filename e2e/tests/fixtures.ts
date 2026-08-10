import type { APIRequestContext, Page } from "@playwright/test";
import { expect } from "@playwright/test";

export const CREDENTIALS = {
  username: process.env.AUTH_USERNAME || "creator",
  password: process.env.AUTH_PASSWORD || "creator-compass",
};

/** Dates relative to today, so seeded fixtures never go stale. */
export function isoOffset(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

const roadmapTask = (n: number, actionType: string, mode: string, status: string) => ({
  id: `roadmap_task_${n}`,
  order: n,
  title: `Action ${n}`,
  description: `Description for action ${n}`,
  actionType,
  completionMode: mode,
  estimatedMinutes: 20,
  required: true,
  status,
  completedAt: null,
});

/**
 * A deterministic starting point.
 *
 * Chosen so one seed exercises the failure modes that used to be invisible:
 * an overdue block (Recovery Mode), a 21:00 block (the week grid used to drop
 * odd hours), an unscheduled block (the loose-blocks tray), and four blocks on
 * one day (the month cell's "+N more" overflow).
 */
export const seedState = {
  reset: true,
  profile: {
    niche: "Personal finance",
    level: "Beginner",
    platform: "Instagram",
    goal: "Publish one useful carousel every week",
    time: "3 hours / week",
    confidence: "Nervous, but ready",
    days: ["Tuesday", "Thursday", "Saturday"],
  },
  roadmap: {
    id: "roadmap_one",
    title: "Four weeks to a confident publish",
    summary: "Start small and build a rhythm you can keep.",
    createdAt: "2026-08-01T09:00:00+00:00",
    weeks: [
      {
        id: "week_one",
        week: 1,
        title: "Start small",
        outcome: "Publish one useful carousel",
        unlocked: true,
        tasks: [
          roadmapTask(1, "vault", "product_event", "available"),
          roadmapTask(2, "publish", "product_event", "locked"),
          roadmapTask(3, "reflect", "manual", "locked"),
        ],
      },
      ...[2, 3, 4].map((n) => ({
        id: `week_${n}`,
        week: n,
        title: `Week ${n}`,
        outcome: `Outcome ${n}`,
        unlocked: false,
        tasks: [
          roadmapTask(n * 10 + 1, "create", "manual", "locked"),
          roadmapTask(n * 10 + 2, "publish", "product_event", "locked"),
        ],
      })),
    ],
  },
  ideas: [
    {
      id: "idea_one",
      createdAt: "2026-08-05T09:00:00+00:00",
      text: "People keep asking me how I track spending without a spreadsheet.",
      image: null,
      status: "active",
      source: "creator",
      analysis: {
        title: "Tracking spending without spreadsheets",
        summary: "A recurring question worth a beginner-friendly answer.",
        type: "Observation",
        themes: ["Budgeting", "Beginner"],
        possibleAngles: ["Show the three apps", "Show the envelope method"],
      },
    },
  ],
  projects: [
    {
      id: "project_seeded",
      title: "Your first ITR carousel",
      totalMinutes: 75,
      direction: {
        title: "Tracking spending without spreadsheets",
        format: "5-slide carousel",
        audience: "Beginners who avoid spreadsheets",
        rationale: "Answers a question your audience already asks.",
        hook: "You don't need a spreadsheet to know where your money goes.",
      },
      createdAt: "2026-08-08T09:00:00+00:00",
      status: "active",
      publishTarget: isoOffset(6),
      draft: "",
      tasks: [
        { id: "task_overdue", title: "Research 3 essential points", minutes: 20, day: "Tuesday", type: "Research", done: false, scheduledDate: isoOffset(-3), scheduledTime: "19:00" },
        { id: "task_done", title: "Collect three real examples", minutes: 15, day: "Tuesday", type: "Research", done: true, scheduledDate: isoOffset(-1), scheduledTime: "18:00" },
        { id: "task_late", title: "Write the 5-slide outline", minutes: 15, day: "Thursday", type: "Draft", done: false, scheduledDate: isoOffset(1), scheduledTime: "21:00" },
        { id: "task_loose", title: "Practice the opening hook", minutes: 30, day: "Saturday", type: "Record", done: false, scheduledDate: null, scheduledTime: null },
        { id: "task_p1", title: "Design slide 1", minutes: 10, day: "Saturday", type: "Create", done: false, scheduledDate: isoOffset(2), scheduledTime: "09:00" },
        { id: "task_p2", title: "Design slide 2", minutes: 10, day: "Saturday", type: "Create", done: false, scheduledDate: isoOffset(2), scheduledTime: "10:00" },
        { id: "task_p3", title: "Design slide 3", minutes: 10, day: "Saturday", type: "Create", done: false, scheduledDate: isoOffset(2), scheduledTime: "11:00" },
        { id: "task_p4", title: "Design, check, and post", minutes: 10, day: "Saturday", type: "Publish", done: false, scheduledDate: isoOffset(2), scheduledTime: "14:00" },
      ],
    },
  ],
  practices: [],
  actions: [],
  events: [],
  focusProjectId: "project_seeded",
  rewards: { coins: 120, streak: 6, badges: ["Week in Motion"], coinHistory: [], excusedDays: [] },
};

/** A finished check the AI would otherwise have to produce, so specs stay offline. */
export const UNREADY_CHECK = {
  score: 44,
  ready: false,
  checks: {
    hook: { score: 40, feedback: "Opens too slowly." },
    clarity: { score: 55, feedback: "The middle drags." },
    audienceFit: { score: 70, feedback: "Right audience." },
    caption: { score: 35, feedback: "No call to action." },
  },
  suggestedRevision: "Open with the number, then the method.",
  safetyNote: "Verify the tax figures before posting.",
};

export const READY_CHECK = { ...UNREADY_CHECK, score: 88, ready: true, suggestedRevision: "" };

/**
 * Write deterministic state.
 *
 * Goes through POST /api/dev/seed rather than the JSON file directly, so it
 * takes the same lock, atomic write and migration path as any other mutation
 * and cannot race the running backend.
 */
export async function seed(request: APIRequestContext, overrides: Record<string, unknown> = {}) {
  const response = await request.post("/api/dev/seed", { data: { ...seedState, ...overrides } });
  expect(
    response.ok(),
    `seed failed (${response.status()}). Is ENABLE_DEV_SEED=true on the backend?`,
  ).toBeTruthy();
}

export async function readState(request: APIRequestContext) {
  const response = await request.get("/api/state");
  expect(response.ok()).toBeTruthy();
  return response.json();
}

/** Navigate and wait for the app to actually paint, not just for the document. */
export async function visit(page: Page, route: string) {
  await page.goto(route, { waitUntil: "domcontentloaded" });
  await page.locator("h1").first().waitFor({ state: "visible" });
}

/**
 * Perform an HTML5 drag and drop.
 *
 * `locator.dragTo` drives the mouse, which does not start a native HTML5 drag,
 * so it silently does nothing against `draggable` elements. Dispatching the
 * real events with a shared DataTransfer exercises the handlers the app
 * actually registers.
 */
export async function htmlDragAndDrop(page: Page, sourceSelector: string, targetSelector: string) {
  await page.evaluate(
    ([source, target]) => {
      const from = document.querySelector(source);
      const to = document.querySelector(target);
      if (!from || !to) throw new Error(`drag failed: missing ${from ? target : source}`);
      const dataTransfer = new DataTransfer();
      const fire = (element: Element, type: string) =>
        element.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer }));
      fire(from, "dragstart");
      fire(to, "dragover");
      fire(to, "drop");
      fire(from, "dragend");
    },
    [sourceSelector, targetSelector],
  );
}
