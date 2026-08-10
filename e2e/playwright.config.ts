import { defineConfig, devices } from "@playwright/test";

/**
 * These specs drive the whole stack, not just the frontend: they assert against
 * `/api/state` after every interaction so a passing test means the change was
 * persisted, not merely rendered optimistically.
 *
 * The stack is expected to be already running (`npm run docker:dev`). There is
 * no `webServer` block on purpose — compose owns the lifecycle, and the backend
 * needs a real AI key that this config has no business handling.
 */
export default defineConfig({
  testDir: "./tests",
  fullyParallel: false, // the store is single-tenant; parallel specs would fight
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : [["list"]],
  use: {
    baseURL: process.env.E2E_BASE_URL || "http://localhost:5173",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    actionTimeout: 15_000,
  },
  projects: [
    { name: "setup", testMatch: /auth\.setup\.ts/ },
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], storageState: "e2e/.auth/user.json" },
      dependencies: ["setup"],
    },
  ],
});
