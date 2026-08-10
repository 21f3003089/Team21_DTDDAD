import { test, expect, type Page } from "@playwright/test";
import { seed, visit } from "./fixtures";

/**
 * The dead-end crawler.
 *
 * Walks every route, clicks every enabled control in isolation, and fails on
 * any that produced no navigation, no network request, no DOM change and no
 * file picker. That combination is precisely the bug this whole effort started
 * from: a Recovery Mode button rendered enabled with no `onClick` at all, while
 * the Progress screen advertised a reward for pressing it.
 *
 * State is reseeded before every single click so one control's side effects can
 * never change what the next control sees. Without that the crawl is
 * order-dependent and its findings are noise.
 */

const ROUTES = ["/home", "/roadmap", "/ideas", "/planner", "/progress", "/settings"];
const SELECTOR = "button:visible:not([disabled]), a[href]:visible";
// Ends the session rather than revealing anything; covered by its own spec.
const SKIP = /log ?out|sign out/i;
const SETTLE_MS = 700;

interface ControlInfo {
  label: string;
  tag: string;
  cls: string;
  href: string | null;
  isBrand: boolean;
  isSelected: boolean;
}

async function describe(handle: ReturnType<Page["locator"]>): Promise<ControlInfo> {
  return handle.evaluate((el) => ({
    label: (el.getAttribute("aria-label") || el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 58) || "(no label)",
    tag: el.tagName.toLowerCase(),
    cls: (el.className?.toString?.() ?? "").trim().slice(0, 40),
    href: el.getAttribute("href"),
    isBrand: el.classList.contains("brand"),
    // An already-chosen option in a radio-style group correctly does nothing.
    isSelected: el.getAttribute("aria-pressed") === "true" || el.classList.contains("selected"),
  }));
}

/** A control pointing at the page you are already on is meant to be inert. */
function pointsHere(info: ControlInfo, route: string) {
  if (info.href === route) return true;
  if (info.cls.split(/\s+/).includes("active")) return true;
  if (info.isSelected) return true;
  return info.isBrand && route === "/home";
}

/** Reload until the app paints; the dev server can stall under rapid reloads. */
async function open(page: Page, route: string, attempts = 3) {
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      await visit(page, route);
      await page.waitForTimeout(300);
      return;
    } catch (error) {
      if (attempt === attempts) throw error;
      await page.waitForTimeout(1500);
    }
  }
}

for (const route of ROUTES) {
  test(`every control on ${route} does something`, async ({ page, request }) => {
    test.slow();
    await seed(request);
    await open(page, route);
    const total = await page.locator(SELECTOR).count();
    const dead: string[] = [];

    for (let index = 0; index < total; index += 1) {
      await seed(request);
      await open(page, route);
      const controls = page.locator(SELECTOR);
      if (index >= (await controls.count())) break;
      const control = controls.nth(index);
      const info = await describe(control);
      if (SKIP.test(info.label) || pointsHere(info, route)) continue;

      const beforeUrl = page.url();
      const beforeHtml = await page.locator("body").innerHTML();
      let requested = false;
      let pickedFile = false;
      const onRequest = (req: { url(): string }) => { if (req.url().includes("/api/")) requested = true; };
      const onFileChooser = () => { pickedFile = true; };
      page.on("request", onRequest);
      page.on("filechooser", onFileChooser);

      try {
        await control.click({ timeout: 5000 });
        await page.waitForTimeout(SETTLE_MS);
      } catch {
        page.off("request", onRequest);
        page.off("filechooser", onFileChooser);
        continue;
      }
      page.off("request", onRequest);
      page.off("filechooser", onFileChooser);

      const navigated = beforeUrl !== page.url();
      const changed = beforeHtml !== (await page.locator("body").innerHTML());
      if (!navigated && !changed && !requested && !pickedFile) {
        dead.push(`"${info.label}" (${info.tag}.${info.cls})`);
      }
    }

    expect(dead, `dead controls on ${route}`).toEqual([]);
  });
}

test("no screen is a one-way door", async ({ page, request }) => {
  await seed(request);
  for (const route of ROUTES) {
    await open(page, route);
    // Beyond the nav chrome, every screen must offer at least one route onward
    // in its own content — the Roadmap used to offer none at all.
    const contentLinks = await page.locator(".content button, .content a[href]").count();
    expect(contentLinks, `${route} has no outbound control in its content`).toBeGreaterThan(0);
  }
});
