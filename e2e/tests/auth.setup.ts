import { test as setup, expect } from "@playwright/test";
import { CREDENTIALS } from "./fixtures";

/**
 * The session cookie is httpOnly, so it cannot be injected from page script.
 * Log in through the API once and reuse the storage state for every spec.
 */
setup("authenticate", async ({ page }) => {
  const response = await page.request.post("/api/auth/login", { data: CREDENTIALS });
  expect(response.ok(), `login failed: ${response.status()} — check AUTH_USERNAME/AUTH_PASSWORD`).toBeTruthy();
  await page.context().storageState({ path: "e2e/.auth/user.json" });
});
