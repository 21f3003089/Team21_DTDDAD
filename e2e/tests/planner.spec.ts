import { test, expect } from "@playwright/test";
import { htmlDragAndDrop, isoOffset, readState, seed, seedState, UNREADY_CHECK, visit } from "./fixtures";

test.describe("Planner calendar", () => {
  test.beforeEach(async ({ request }) => seed(request));

  test("shows blocks on their real dates and reveals overflow", async ({ page }) => {
    await visit(page, "/planner");
    await expect(page.getByRole("button", { name: /Research 3 essential points/ }).first()).toBeVisible();

    // Four blocks share a day; the fourth used to be unreachable behind a
    // non-interactive "+1 more" label.
    const overflow = page.locator(".day-overflow").first();
    await expect(overflow).toBeVisible();
    await overflow.click();
    await expect(page.locator(".agenda-view")).toBeVisible();
    await expect(page.locator(".agenda-view > button")).toHaveCount(4);
  });

  test("week view does not swallow odd-hour blocks", async ({ page }) => {
    await visit(page, "/planner");
    await page.getByRole("button", { name: "week", exact: true }).click();
    // A 21:00 block matched no cell when the grid used two-hour slots.
    await expect(page.locator(".week-calendar").getByText("Write the 5-slide outline")).toBeVisible();
    // Untimed work gets its own row rather than posing as 8am.
    await expect(page.locator(".week-row--flexible")).toBeVisible();
  });

  test("an unscheduled block can be dropped onto the agenda and persists", async ({ page, request }) => {
    await visit(page, "/planner");
    await page.getByRole("button", { name: "agenda", exact: true }).click();
    await expect(page.locator(".unscheduled-tray button").first()).toBeVisible();
    // The agenda's empty state has always invited a drag; it had no drop
    // handler at all until now.
    await htmlDragAndDrop(page, ".unscheduled-tray button", ".agenda-view");
    await page.waitForTimeout(1500);

    const state = await readState(request);
    const task = state.projects[0].tasks.find((item: { id: string }) => item.id === "task_loose");
    expect(task.scheduledDate, "the dropped block was actually saved").not.toBeNull();
  });

  test("empty planner offers a way out instead of naming a destination", async ({ page, request }) => {
    await seed(request, { projects: [], focusProjectId: null });
    await visit(page, "/planner");
    await expect(page.getByText("No active project yet")).toBeVisible();
    await page.getByRole("button", { name: /Find an idea/ }).click();
    await expect(page).toHaveURL(/\/ideas$/);
  });

  test("archiving leaves a consistent selection and can be undone", async ({ page, request }) => {
    await seed(request, { projects: [seedState.projects[0], { ...seedState.projects[0], id: "project_two", title: "Second project" }] });
    await visit(page, "/planner");
    await page.getByRole("button", { name: /Archive/ }).click();
    await page.waitForTimeout(1200);

    // The archived project used to stay selected while vanishing from the
    // options, leaving the select showing a value that matched nothing.
    const selected = await page.locator(".project-select select").inputValue();
    const options = await page.locator(".project-select option").evaluateAll((nodes) => nodes.map((n) => (n as HTMLOptionElement).value));
    expect(options).toContain(selected);

    await page.locator(".undo-bar button").click();
    await page.waitForTimeout(1200);
    const state = await readState(request);
    expect(state.projects.every((p: { status: string }) => p.status !== "archived")).toBeTruthy();
  });
});

test.describe("Rescheduling a block", () => {
  test.beforeEach(async ({ request }) => seed(request));

  test("suggests slots on available days, with a truthful planner check", async ({ page }) => {
    await visit(page, "/planner");
    await page.getByRole("button", { name: /Write the 5-slide outline/ }).first().click();
    await expect(page.locator(".task-drawer")).toBeVisible();

    const options = page.locator(".drawer-field select option");
    await expect.poll(async () => options.count(), { message: "suggested slots load" }).toBeGreaterThan(1);

    // The profile allows Tuesday, Thursday and Saturday only.
    const labels = await options.allInnerTexts();
    const suggested = labels.filter((label) => !label.includes("specific date"));
    for (const label of suggested) {
      expect(label, `slot on an unavailable day: ${label}`).toMatch(/^(Tuesday|Thursday|Saturday)/);
    }

    await expect(page.locator(".planner-check")).toBeVisible();
    const message = await page.locator(".planner-check p").innerText();
    expect(message.length).toBeGreaterThan(10);
    // The product principles forbid guilt-based messaging.
    expect(message.toLowerCase()).not.toMatch(/failed|behind|broken|lost your/);
  });

  test("'make it lighter' shrinks the block and survives a reload", async ({ page, request }) => {
    await visit(page, "/planner");
    await page.getByRole("button", { name: /Write the 5-slide outline/ }).first().click();
    await expect(page.locator(".size-tiles .size-tile")).toHaveCount(2);
    await page.locator(".size-tile", { hasText: "Make it lighter" }).click();
    await page.getByRole("button", { name: "Save change" }).click();
    await page.waitForTimeout(1500);

    const state = await readState(request);
    const task = state.projects[0].tasks.find((item: { id: string }) => item.id === "task_late");
    expect(task.minutes).toBeLessThan(15);
    expect(task.originalMinutes, "the original scope is remembered").toBe(15);
  });

  test("cancelling discards the edit", async ({ page, request }) => {
    await visit(page, "/planner");
    await page.getByRole("button", { name: /Write the 5-slide outline/ }).first().click();
    await page.locator(".size-tile", { hasText: "Make it lighter" }).click();
    await page.getByRole("button", { name: "Cancel" }).click();
    await page.waitForTimeout(800);

    const state = await readState(request);
    const task = state.projects[0].tasks.find((item: { id: string }) => item.id === "task_late");
    expect(task.minutes, "cancel means cancel").toBe(15);
  });
});

test.describe("Draft and pre-publish", () => {
  test("the draft survives leaving the screen", async ({ page, request }) => {
    await seed(request);
    await visit(page, "/planner");
    await page.locator(".draft-field textarea").fill("Typed but never explicitly saved.");
    await page.waitForTimeout(1500);
    await visit(page, "/home");
    await visit(page, "/planner");
    await expect(page.locator(".draft-field textarea")).toHaveValue("Typed but never explicitly saved.");
  });

  test("every part of the check is shown, and publishing is never a dead end", async ({ page, request }) => {
    await seed(request, {
      projects: [{ ...seedState.projects[0], draft: "My draft text", lastCheck: UNREADY_CHECK }],
    });
    await visit(page, "/planner");

    // The old UI fetched all of this and rendered only the score.
    const report = page.locator(".check-report");
    await expect(report).toContainText("Opens too slowly");
    await expect(report).toContainText("The middle drags");
    await expect(report).toContainText("No call to action");
    await expect(page.locator(".check-suggestion")).toContainText("Open with the number");
    await expect(page.locator(".check-safety")).toContainText("Verify the tax figures");

    // An unready check used to make Progress permanently unreachable.
    await expect(page.getByRole("button", { name: "Publish anyway" })).toBeVisible();
  });

  test("publishing awards once and cannot be repeated", async ({ page, request }) => {
    await seed(request, {
      projects: [{ ...seedState.projects[0], draft: "Ready to go", lastCheck: UNREADY_CHECK }],
    });
    const before = await readState(request);
    await visit(page, "/planner");
    await page.getByRole("button", { name: "Publish anyway" }).click();

    await expect(page).toHaveURL(/\/progress$/);
    const after = await readState(request);
    expect(after.projects[0].status).toBe("published");
    expect(after.rewards.coins).toBe(before.rewards.coins + 40);
    expect(after.rewards.badges).toContain("First Publish");
    // Closes the loop back to the Vault.
    expect(after.ideas[0].status).toBe("covered");

    // Five clicks used to be worth +200 coins and +5 streak.
    const repeat = await request.post("/api/projects/project_seeded/publish", { data: { override: true } });
    expect(repeat.status()).toBe(409);
    const unchanged = await readState(request);
    expect(unchanged.rewards.coins).toBe(after.rewards.coins);
  });
});

test.describe("Recovery Mode", () => {
  test.beforeEach(async ({ request }) => seed(request));

  test("offers a lighter plan and protects the rhythm", async ({ page, request }) => {
    await visit(page, "/planner");
    await expect(page.locator(".recovery-banner")).toBeVisible();
    await page.locator(".recovery-banner").click();

    const panel = page.locator(".recovery-panel");
    await expect(panel).toBeVisible();
    await expect(panel).toContainText("rhythm remains intact");
    await expect(panel).toContainText("Recovery is part of consistency");
    // "avoid guilt- or punishment-based messaging"
    await expect(panel).not.toContainText(/failed|behind|broken|lost your/i);

    const blocks = panel.locator(".recovery-blocks > div");
    await expect.poll(async () => blocks.count()).toBeGreaterThan(0);
    expect(await blocks.count()).toBeLessThanOrEqual(3);

    const before = await readState(request);
    await panel.getByRole("button", { name: "Use lighter plan" }).click();
    await expect(panel).toBeHidden();

    const after = await readState(request);
    expect(after.rewards.coins, "Progress advertises +20 for Recovery Mode").toBe(before.rewards.coins + 20);
    expect(after.rewards.streak, "recovery must never cost the streak").toBeGreaterThanOrEqual(before.rewards.streak);
    expect(after.rewards.excusedDays.length, "missed days are excused, not punished").toBeGreaterThan(0);
  });

  test("the reward cannot be claimed twice", async ({ request }) => {
    const status = await (await request.get("/api/planner/recovery")).json();
    const first = await request.post("/api/planner/recovery/accept", { data: { planId: status.plan.id } });
    expect(first.ok()).toBeTruthy();
    const afterFirst = await readState(request);

    // The second call is refused either because the plan is already taken (409)
    // or because the work is now in the future so there is nothing left to
    // recover (404). Both are correct; what must never happen is a second +20.
    const second = await request.post("/api/planner/recovery/accept", { data: { planId: status.plan.id } });
    expect([404, 409]).toContain(second.status());
    const afterSecond = await readState(request);
    expect(afterSecond.rewards.coins).toBe(afterFirst.rewards.coins);
  });

  test("the client cannot invent a plan of its own", async ({ request }) => {
    // AI_SECURITY: the application owns dates, durations and ids — including
    // against its own frontend.
    const response = await request.post("/api/planner/recovery/accept", { data: { planId: "recovery_made_up" } });
    expect([404, 409]).toContain(response.status());
  });

  test("with nothing missed it still opens, and offers a lighter week anyway", async ({ page, request }) => {
    await seed(request, {
      projects: [{
        ...seedState.projects[0],
        tasks: [{ id: "task_future", title: "Future block", minutes: 20, day: "Thursday", type: "Draft", done: false, scheduledDate: isoOffset(3), scheduledTime: "19:00" }],
      }],
    });
    await visit(page, "/planner");
    await page.getByRole("button", { name: /Make this week lighter/ }).click();
    await expect(page.locator(".recovery-panel")).toContainText("Nothing has slipped");
  });
});
