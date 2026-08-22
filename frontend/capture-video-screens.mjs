import {chromium} from "playwright";
import {mkdir} from "node:fs/promises";

const output = new URL("../../creator-compass-video/public/screens-desktop/", import.meta.url);
await mkdir(output, {recursive: true});

const browser = await chromium.launch({headless: true});
const context = await browser.newContext({viewport: {width: 1600, height: 900}, deviceScaleFactor: 1});
const page = await context.newPage();

const shot = async (name) => {
  await page.waitForTimeout(400);
  await page.screenshot({path: new URL(name, output).pathname, fullPage: false});
};

await page.goto("http://127.0.0.1:5173/welcome", {waitUntil: "networkidle"});
await page.evaluate(() => localStorage.clear());
await page.goto("http://127.0.0.1:5173/onboarding", {waitUntil: "networkidle"});

await page.getByPlaceholder("e.g. Abhinav").fill("Riya");
await page.getByRole("button", {name: /Continue/}).click();
await page.locator("select").first().selectOption("finance");
await page.getByRole("button", {name: /Just starting/}).click();
await page.getByRole("button", {name: /Instagram/}).click();
await page.getByRole("button", {name: /Continue/}).click();
await page.getByRole("button", {name: /3 hours/}).click();
await page.getByRole("button", {name: /Continue/}).click();
await page.getByPlaceholder("e.g. Publish 3 videos this month").fill("Publish 4 jargon-free money carousels this month");
await shot("01-onboarding-real.png");
await page.getByRole("button", {name: /Build my four weeks/}).click();
await page.waitForURL("**/plan");
await shot("02-plan-real.png");

await page.goto("http://127.0.0.1:5173/ideas", {waitUntil: "networkidle"});
await page.getByPlaceholder(/question, observation/).fill("My first salary disappeared faster than I expected because I never separated fixed expenses from everyday spending. A simple three-account system finally made the month feel predictable.");
await page.getByRole("button", {name: /Save to Vault/}).click();
await page.getByRole("button", {name: /Show 3 angles/}).click();
await shot("03-ideas-real.png");
await page.getByText("Make this one").first().click();
await page.waitForURL("**/studio");

const draft = "Your salary did not disappear because you bought one expensive thing. It disappeared through dozens of small decisions that had no boundary. I fixed this by splitting income into three accounts on payday: fixed expenses, everyday spending, and future goals. The amounts matter less than making each rupee choose a job before the month begins. Start with the split you can maintain, then adjust it after one honest month.";
await page.locator("textarea").fill(draft);
await page.waitForTimeout(900);
await shot("04-studio-real.png");
await page.locator(".pipeline__stage").nth(1).click();
await page.getByRole("button", {name: /Check my draft/}).click();
await shot("05-prepublish-real.png");

await page.goto("http://127.0.0.1:5173/practice", {waitUntil: "networkidle"});
await page.getByRole("button", {name: /Start your first take/}).click();
await page.waitForTimeout(13000);
await page.getByRole("button", {name: /Stop and score/}).click();
await shot("06-practice-real.png");

await page.goto("http://127.0.0.1:5173/progress", {waitUntil: "networkidle"});
await shot("07-progress-real.png");

await page.evaluate(() => {
  const key = "creator-compass:state";
  const state = JSON.parse(localStorage.getItem(key));
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const target = state.cycle.milestones.find((item) => !item.completedAt);
  target.scheduledFor = yesterday;
  localStorage.setItem(key, JSON.stringify(state));
});
await page.goto("http://127.0.0.1:5173/home", {waitUntil: "networkidle"});
await shot("08-recovery-real.png");

await browser.close();
console.log("Captured eight real desktop application screens.");
