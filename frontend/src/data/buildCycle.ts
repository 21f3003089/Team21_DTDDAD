import { PLATFORM_FORMAT_ONE, themeById } from "./themes";
import { newId } from "./ids";
import type { Cycle, CycleWeek, Milestone, MilestoneType, Profile } from "../types";
import { addDays, isoDate, WEEKDAY_INDEX } from "../calendar";

/**
 * Building the four weeks.
 *
 * This is the "personalized roadmap" from the deck, and it is also the project
 * plan — there is no longer a separate list of projects, because nobody could
 * ever explain how the two related. A cycle produces **three pieces**: one in
 * week 1 to break the seal, then one each in weeks 3 and 4 once there is a
 * rhythm. Week 2 is deliberately production-free; it is where practice and
 * craft live, and every research participant who burned out did so by treating
 * every week as a publishing week.
 *
 * Milestone counts flex with the hours the creator actually has. Someone with
 * three hours a week gets the spine; someone with eight gets the enrichment
 * milestones too, marked optional so they never block a week.
 */

interface Spec {
  type: MilestoneType;
  title: (context: Context) => string;
  detail: (context: Context) => string;
  minutes: number;
  required: boolean;
  /** Only included when the creator has room for it. */
  minHours?: number;
}

interface Context {
  niche: string;
  subject: string;
  audience: string;
  painPoint: string;
  win: string;
  format: string;
  formatPlural: string;
  platform: string;
}

const WEEK_ONE: Spec[] = [
  {
    type: "capture", required: true, minutes: 10,
    title: () => "Capture your first real observation",
    detail: (c) => `Something you noticed, or were asked, about ${c.subject}. One or two sentences is plenty.`,
  },
  {
    type: "develop", required: true, minutes: 15,
    title: () => "Pick the angle you would actually watch",
    detail: (c) => `Three angles, one idea. Choose the one you would stop scrolling for as ${c.audience}.`,
  },
  {
    type: "draft", required: true, minutes: 35,
    title: (c) => `Draft your first ${c.format}`,
    detail: () => "Write it badly on purpose. Editing a bad draft is easier than starting a good one.",
  },
  {
    type: "review", required: true, minutes: 10,
    title: () => "Run the pre-publish check",
    detail: () => "Hook, clarity, audience fit, caption, claims. It takes a minute and catches the obvious.",
  },
  {
    type: "publish", required: true, minutes: 20,
    title: (c) => `Publish it on ${c.platform}`,
    detail: () => "Done beats perfect. The first one is the hardest and it is downhill after it.",
  },
  {
    type: "capture", required: false, minutes: 10, minHours: 5,
    title: () => "Bank a second idea while you are here",
    detail: () => "A backlog of one is what makes next week calm instead of frantic.",
  },
];

const WEEK_TWO: Spec[] = [
  {
    type: "practice", required: true, minutes: 15,
    title: () => "Rehearse an opening out loud",
    detail: () => "One private take. Nobody hears it but you, and the Studio scores the delivery.",
  },
  {
    type: "research", required: true, minutes: 25,
    title: (c) => `Collect 3 things ${c.audience} keep asking`,
    detail: (c) => `Comments, messages, or what people ask you in person about ${c.subject}.`,
  },
  {
    type: "practice", required: true, minutes: 15,
    title: () => "Take two: fix one thing only",
    detail: () => "Pick the single note from your last take and run it again. One change per take.",
  },
  {
    type: "reflect", required: true, minutes: 10,
    title: () => "Write down what felt different",
    detail: () => "Two lines. This is for you, not for an audience.",
  },
  {
    type: "practice", required: false, minutes: 15, minHours: 5,
    title: () => "A third take, for the hook alone",
    detail: () => "The first three seconds do most of the work. Spend a take on just those.",
  },
];

const WEEK_THREE: Spec[] = [
  {
    type: "develop", required: true, minutes: 15,
    title: () => "Turn a banked idea into an angle",
    detail: () => "You already have the raw material. This is the cheap part.",
  },
  {
    type: "draft", required: true, minutes: 35,
    title: (c) => `Draft your second ${c.format}`,
    detail: () => "Same process as week 1. It should cost you noticeably less this time.",
  },
  {
    type: "review", required: true, minutes: 10,
    title: () => "Check it before it goes out",
    detail: () => "You know the drill. Look especially at the opening line.",
  },
  {
    type: "publish", required: true, minutes: 20,
    title: () => "Publish the second one",
    detail: () => "Same process, less hesitation. That is the whole win this week.",
  },
  {
    type: "research", required: false, minutes: 20, minHours: 5,
    title: () => "Batch the research for next week",
    detail: () => "Doing it now makes week 4 cost half as much.",
  },
];

const WEEK_FOUR: Spec[] = [
  {
    type: "draft", required: true, minutes: 35,
    title: (c) => `Draft the last ${c.format} of the cycle`,
    detail: (c) => `Aim it squarely at ${c.painPoint}.`,
  },
  {
    type: "practice", required: true, minutes: 15,
    title: () => "One take before you record for real",
    detail: () => "Compare the score to week 2. That gap is the month's real result.",
  },
  {
    type: "review", required: true, minutes: 10,
    title: () => "Final check",
    detail: () => "Last one of the cycle. Make the caption earn a reply.",
  },
  {
    type: "publish", required: true, minutes: 20,
    title: () => "Publish it",
    detail: (c) => `Three published in four weeks. That is ${c.win}.`,
  },
  {
    type: "reflect", required: true, minutes: 15,
    title: () => "Review your four weeks",
    detail: () => "Look at what you finished, not at who watched. Then set the next goal.",
  },
];

const WEEK_PLANS: { spec: Spec[]; week: CycleWeek }[] = [
  {
    spec: WEEK_ONE,
    week: { week: 1, title: "Break the seal", outcome: "One piece published, however rough.", focus: "Shipping" },
  },
  {
    spec: WEEK_TWO,
    week: { week: 2, title: "Work on the craft", outcome: "Your delivery measurably steadier.", focus: "Practice" },
  },
  {
    spec: WEEK_THREE,
    week: { week: 3, title: "Find the rhythm", outcome: "A second piece out, for less effort.", focus: "Repeatability" },
  },
  {
    spec: WEEK_FOUR,
    week: { week: 4, title: "Close the loop", outcome: "Three published, and a plan for next month.", focus: "Consistency" },
  },
];

export const CYCLE_DAYS = 28;

export function scheduleMilestones(milestones: Milestone[], profile: Profile, startedAt: Date, excluded = new Set<string>()): Milestone[] {
  const wanted = new Set(profile.days.map((day) => WEEKDAY_INDEX[day]));
  const queues = new Map<number, Milestone[]>();
  milestones.filter((milestone) => !milestone.scheduledFor && !excluded.has(milestone.id))
    .forEach((milestone) => queues.set(milestone.week, [...(queues.get(milestone.week) ?? []), milestone]));

  for (let offset = 0; offset < CYCLE_DAYS; offset += 1) {
    const date = addDays(startedAt, offset);
    if (!wanted.has(date.getDay())) continue;
    const week = Math.min(4, Math.floor(offset / 7) + 1);
    const queue = queues.get(week) ?? [];
    const weekday = date.toLocaleDateString("en-GB", { weekday: "short" });
    let capacity = Math.max(30, Math.round((profile.hoursByDay?.[weekday] ?? profile.hoursPerWeek / Math.max(1, profile.days.length)) * 60));
    while (queue.length && capacity > 0) {
      const milestone = queue.shift()!;
      milestone.scheduledFor = isoDate(date);
      capacity -= milestone.minutes;
    }
  }

  // If a week had fewer selected creation days than tasks, keep the work in
  // that week by placing the remainder on its final selected day.
  for (const [week, queue] of queues) {
    if (!queue.length) continue;
    let fallback = addDays(startedAt, week * 7 - 1);
    for (let back = 0; back < 7 && !wanted.has(fallback.getDay()); back += 1) fallback = addDays(fallback, -1);
    queue.forEach((milestone) => { milestone.scheduledFor = isoDate(fallback); });
  }
  return milestones;
}

function contextFor(profile: Profile): Context {
  const theme = themeById(profile.theme);
  const destinations = profile.platforms?.length ? profile.platforms : [profile.platform];
  const platformLabel = profile.platformStrategy === "Adapt for both" && destinations.length > 1
    ? `${destinations.join(" + ")} with a tailored version for each`
    : `${profile.platform} first${destinations.length > 1 ? `, then adapt for ${destinations.find((item) => item !== profile.platform)}` : ""}`;
  return {
    niche: profile.niche,
    subject: theme.vocabulary.subject,
    audience: theme.vocabulary.audience,
    painPoint: theme.vocabulary.painPoint,
    win: theme.vocabulary.win,
    format: PLATFORM_FORMAT_ONE[profile.platform],
    formatPlural: profile.platform === "YouTube" ? "videos" : "carousels",
    platform: platformLabel,
  };
}

export function buildCycle(profile: Profile, number = 1, startedAt = new Date()): Cycle {
  const context = contextFor(profile);
  const milestones: Milestone[] = [];

  WEEK_PLANS.forEach(({ spec, week }) => {
    spec
      .filter((item) => !item.minHours || profile.hoursPerWeek >= item.minHours)
      .forEach((item, index) => {
        milestones.push({
          id: newId("ms"),
          week: week.week,
          order: index + 1,
          type: item.type,
          title: item.title(context),
          detail: item.detail(context),
          minutes: item.minutes,
          required: item.required,
          pieceId: null,
          scheduledFor: null,
          scheduledTime: null,
        });
      });
  });

  scheduleMilestones(milestones, profile, startedAt);

  const ends = new Date(startedAt.getTime() + CYCLE_DAYS * 86400000);
  return {
    id: newId("cycle"),
    number,
    title: `Four weeks to a steady ${context.subject} rhythm`,
    summary:
      `Start with one honest observation about ${context.niche}, publish it before it feels ready, ` +
      `then build the habit around it. Three pieces, four weeks, sized for ${profile.hoursPerWeek} hours a week.`,
    startedAt: startedAt.toISOString(),
    endsAt: ends.toISOString(),
    goal: profile.goal,
    niche: profile.niche,
    platform: profile.platform,
    weeks: WEEK_PLANS.map((plan) => plan.week),
    milestones,
  };
}
