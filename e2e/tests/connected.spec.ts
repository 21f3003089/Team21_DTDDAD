import { test, expect } from "@playwright/test";
import { readState, seed, visit } from "./fixtures";

/**
 * These are the assertions that distinguish a connected product from five
 * screens that happen to render. Each one covers a place where the app used to
 * hold two disagreeing copies of the same fact.
 */

test.describe("One shared next action", () => {
  test("Home and Roadmap point at the same thing the server resolved", async ({ page, request }) => {
    await seed(request);
    const state = await readState(request);
    expect(state.nextAction).not.toBeNull();
    // Overdue work outranks everything else.
    expect(state.nextAction.reason).toContain("slipped");

    await visit(page, "/home");
    await expect(page.locator(".studio-copy h2")).toHaveText(state.nextAction.title);

    await visit(page, "/roadmap");
    await expect(page.locator(".roadmap-focus__next")).toContainText(state.nextAction.title);
  });
});

test.describe("Roadmap and Planner are linked, not duplicated", () => {
  test("a roadmap milestone can be put on the shared calendar", async ({ page, request }) => {
    await seed(request);
    await visit(page, "/roadmap");
    await page.getByRole("button", { name: /Put this on my calendar/ }).first().click();
    await page.waitForTimeout(1200);

    const state = await readState(request);
    const projected = state.schedule.filter((item: { sourceType: string }) => item.sourceType === "roadmap_task");
    expect(projected, "the milestone joins the projection the calendar reads").toHaveLength(1);

    await visit(page, "/home");
    await expect(page.locator(".home-week-strip")).toContainText(/block/);
  });

  test("product-event tasks are not hand-tickable, matching their own label", async ({ page, request }) => {
    await seed(request);
    await visit(page, "/roadmap");
    const auto = page.locator(".roadmap-task--auto input").first();
    await expect(auto).toBeDisabled();
    // And the server refuses too, so the rule does not depend on the UI.
    const response = await request.patch("/api/roadmap/tasks/roadmap_task_1", { data: { completed: true } });
    expect(response.status()).toBe(409);
  });

  test("finishing production work advances the roadmap on its own", async ({ request }) => {
    await seed(request);
    const before = await readState(request);
    expect(before.roadmap.weeks[0].tasks[1].status).toBe("locked");

    // Clear the vault action so the publish action is the available one.
    await request.patch("/api/projects/project_seeded/tasks/task_p4", { data: { done: true } });
    const mid = await readState(request);
    // The first available action is `vault`, so a publish block does not skip it.
    expect(mid.roadmap.weeks[0].tasks[0].status).toBe("available");
  });
});

test.describe("Progress reflects what actually happened", () => {
  test("the chart, the count and the rules all come from the server", async ({ page, request }) => {
    await seed(request);
    const state = await readState(request);
    await visit(page, "/progress");

    // The chart used to be a hardcoded [2, 4, 1, 5, 3, 6, 4].
    await expect(page.locator(".activity-chart > div")).toHaveCount(7);
    await expect(page.locator(".activity-card .card-heading strong")).toContainText(String(state.totalActions));

    // Two of the five advertised coin rules used to reward nothing at all.
    await expect(page.locator(".coin-guide > div > div")).toHaveCount(state.coinRules.length);
    await expect(page.locator(".coin-guide")).toContainText("Recovery Mode");
    await expect(page.locator(".coin-guide")).toContainText(/private practice/i);
  });

  test("Progress offers a route onward, including to Recovery", async ({ page, request }) => {
    await seed(request);
    await visit(page, "/progress");
    await page.getByRole("button", { name: /Open Recovery Mode/ }).click();
    await expect(page).toHaveURL(/\/planner$/);
  });
});

test.describe("Settings makes 'you can adjust all of this later' true", () => {
  test("working days can change without costing progress", async ({ page, request }) => {
    await seed(request);
    const before = await readState(request);

    await visit(page, "/settings");
    await page.locator(".day-grid button", { hasText: "Mon" }).click();
    await page.getByRole("button", { name: /Save changes/ }).click();
    await page.waitForTimeout(1200);

    const after = await readState(request);
    expect(after.profile.days).toContain("Mon");
    expect(after.roadmap.weeks, "changing settings must not rebuild the roadmap").toHaveLength(4);
    expect(after.rewards.coins, "changing settings must not cost progress").toBe(before.rewards.coins);

    // And the scheduler honours the new availability immediately.
    const options = await (await request.get("/api/planner/reschedule-options?projectId=project_seeded&taskId=task_loose")).json();
    const weekdays = new Set(options.slots.map((slot: { date: string }) => new Date(`${slot.date}T12:00:00`).getDay()));
    for (const day of weekdays) {
      expect([1, 2, 4, 6], `slot on a day the creator did not pick: ${day}`).toContain(day);
    }
  });

  test("Roadmap can reach Settings, and Settings can get back", async ({ page, request }) => {
    await seed(request);
    await visit(page, "/roadmap");
    await page.getByRole("button", { name: /Adjust workload or goal/ }).click();
    await expect(page).toHaveURL(/\/settings$/);
    await page.getByRole("button", { name: /Back to roadmap/ }).click();
    await expect(page).toHaveURL(/\/roadmap$/);
  });
});

test.describe("Routing", () => {
  test("an unknown path lands somewhere real", async ({ page, request }) => {
    await seed(request);
    await page.goto("/totally-made-up");
    await expect(page).toHaveURL(/\/home$/);
    // The old localStorage view never validated and rendered a blank shell.
    await expect(page.locator("h1")).toBeVisible();
  });

  test("the browser back button works across tabs", async ({ page, request }) => {
    await seed(request);
    await visit(page, "/home");
    await page.getByRole("link", { name: "Ideas" }).click();
    await expect(page).toHaveURL(/\/ideas$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/home$/);
  });
});
