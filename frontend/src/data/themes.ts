import type { Platform, Theme } from "../types";

/**
 * The theme catalogue.
 *
 * Onboarding used to take a free-text niche and then ask a model for goal
 * suggestions, which meant a network round trip before the creator could
 * answer the second question. Themes are a closed set, so every suggestion is
 * already here — the dropdown is instant and always sensible.
 *
 * `vocabulary` is what stops the rest of the app sounding like a template. Every
 * local generator — idea angles, directions, pulse signals, practice prompts —
 * reads it, so a gaming creator gets "runs" and "builds" while a finance
 * creator gets "spending" and "savings", from the same code.
 */

export const OTHER_THEME = "other";
export const NICHE_DETAIL_LIMIT = 60;

export const PLATFORM_FORMAT: Record<Platform, string> = { Instagram: "carousels", YouTube: "videos" };
export const PLATFORM_FORMAT_ONE: Record<Platform, string> = { Instagram: "carousel", YouTube: "video" };

export const THEMES: Theme[] = [
  {
    id: "gaming",
    label: "Gaming",
    blurb: "Playthroughs, builds, reviews and the lessons inside them",
    examples: ["A build that finally worked", "Why I quit a game I loved", "Settings nobody explains"],
    goals: {
      Instagram: [
        "Publish 4 carousels breaking down one run each",
        "Turn 6 questions from my friends into 3 carousels",
        "Post 1 build breakdown a week for 4 weeks",
      ],
      YouTube: [
        "Publish 4 gameplay videos with a lesson in each",
        "Make 3 videos answering the questions I get asked most",
        "Publish 1 video a week explaining one decision I made",
      ],
    },
    vocabulary: { subject: "gaming", audience: "players starting out", painPoint: "getting stuck at the same point", win: "finally clearing it" },
  },
  {
    id: "finance",
    label: "Personal finance",
    blurb: "Money decisions explained without the jargon",
    examples: ["My first budget that stuck", "A fee I did not notice", "What I got wrong about saving"],
    goals: {
      Instagram: [
        "Publish 4 carousels explaining one money decision each",
        "Turn 6 real money questions into 3 carousels",
        "Post 1 jargon-free explainer a week for 4 weeks",
      ],
      YouTube: [
        "Publish 4 videos explaining one money decision each",
        "Make 3 videos answering questions people actually ask me",
        "Publish 1 explainer a week for 4 weeks",
      ],
    },
    vocabulary: { subject: "money", audience: "people earning their first salary", painPoint: "not knowing where it all goes", win: "a month that balanced" },
  },
  {
    id: "fitness",
    label: "Fitness & health",
    blurb: "Training, form and the honest middle of a journey",
    examples: ["The week I nearly stopped", "Form I had wrong for a year", "What actually changed"],
    goals: {
      Instagram: [
        "Publish 4 carousels on one movement each",
        "Turn 6 form questions into 3 carousels",
        "Post 1 honest progress update a week for 4 weeks",
      ],
      YouTube: [
        "Publish 4 videos breaking down one movement each",
        "Make 3 videos answering the form questions I get",
        "Publish 1 honest progress video a week for 4 weeks",
      ],
    },
    vocabulary: { subject: "training", audience: "people restarting after a break", painPoint: "starting over again and again", win: "a week you did not miss" },
  },
  {
    id: "cooking",
    label: "Food & cooking",
    blurb: "Recipes, techniques and the shortcuts that survive real life",
    examples: ["The dish I ruined twice", "One pan, four dinners", "A technique worth the effort"],
    goals: {
      Instagram: [
        "Publish 4 carousels on one weeknight dish each",
        "Turn 6 cooking questions into 3 carousels",
        "Post 1 technique breakdown a week for 4 weeks",
      ],
      YouTube: [
        "Publish 4 videos on one weeknight dish each",
        "Make 3 videos answering the cooking questions I get",
        "Publish 1 technique video a week for 4 weeks",
      ],
    },
    vocabulary: { subject: "cooking", audience: "people cooking after work", painPoint: "running out of energy by dinner", win: "a meal that took twenty minutes" },
  },
  {
    id: "study",
    label: "Study & productivity",
    blurb: "How you actually get work done, not how you wish you did",
    examples: ["The system I abandoned", "Revision that stuck", "Why my notes were useless"],
    goals: {
      Instagram: [
        "Publish 4 carousels on one study method each",
        "Turn 6 study questions into 3 carousels",
        "Post 1 method breakdown a week for 4 weeks",
      ],
      YouTube: [
        "Publish 4 videos on one study method each",
        "Make 3 videos answering the questions students ask me",
        "Publish 1 method video a week for 4 weeks",
      ],
    },
    vocabulary: { subject: "studying", audience: "students in their first year", painPoint: "revising for hours and remembering nothing", win: "a session that actually stuck" },
  },
  {
    id: "tech",
    label: "Tech & coding",
    blurb: "Building things, and the bugs that taught you something",
    examples: ["A bug that took three days", "The tool I stopped using", "My first deploy"],
    goals: {
      Instagram: [
        "Publish 4 carousels explaining one concept each",
        "Turn 6 questions from beginners into 3 carousels",
        "Post 1 concept breakdown a week for 4 weeks",
      ],
      YouTube: [
        "Publish 4 videos explaining one concept each",
        "Make 3 videos answering beginner questions I get",
        "Publish 1 build-along video a week for 4 weeks",
      ],
    },
    vocabulary: { subject: "coding", audience: "self-taught beginners", painPoint: "following tutorials and still feeling lost", win: "shipping something that runs" },
  },
  {
    id: "art",
    label: "Art & design",
    blurb: "Process, practice and the work in between the good pieces",
    examples: ["A piece I nearly binned", "How I pick colour", "Practice that changed things"],
    goals: {
      Instagram: [
        "Publish 4 carousels showing one process each",
        "Turn 6 questions about my process into 3 carousels",
        "Post 1 before-and-after a week for 4 weeks",
      ],
      YouTube: [
        "Publish 4 videos showing one process each",
        "Make 3 videos answering process questions I get",
        "Publish 1 timelapse with commentary a week for 4 weeks",
      ],
    },
    vocabulary: { subject: "drawing", audience: "people who stopped making art", painPoint: "hating everything you make", win: "a piece you would show someone" },
  },
  {
    id: "beauty",
    label: "Beauty & lifestyle",
    blurb: "Routines and products, tested honestly",
    examples: ["A routine I actually keep", "Something that did not work", "Five minutes, honestly"],
    goals: {
      Instagram: [
        "Publish 4 carousels on one routine each",
        "Turn 6 questions I get asked into 3 carousels",
        "Post 1 honest review a week for 4 weeks",
      ],
      YouTube: [
        "Publish 4 videos on one routine each",
        "Make 3 videos answering the questions I get asked",
        "Publish 1 honest review a week for 4 weeks",
      ],
    },
    vocabulary: { subject: "routines", audience: "people short on time in the morning", painPoint: "buying things that sit unused", win: "a routine that survived a busy week" },
  },
  {
    id: "travel",
    label: "Travel & places",
    blurb: "Where you went, what it cost, what you would do differently",
    examples: ["A trip that went wrong", "What it actually cost", "The place worth the detour"],
    goals: {
      Instagram: [
        "Publish 4 carousels on one place each",
        "Turn 6 travel questions into 3 carousels",
        "Post 1 honest cost breakdown a week for 4 weeks",
      ],
      YouTube: [
        "Publish 4 videos on one place each",
        "Make 3 videos answering travel questions I get",
        "Publish 1 honest cost breakdown a week for 4 weeks",
      ],
    },
    vocabulary: { subject: "travel", audience: "people planning a first trip alone", painPoint: "guessing at what it will cost", win: "a trip that stayed on budget" },
  },
  {
    id: "music",
    label: "Music",
    blurb: "Playing, producing and the practice underneath it",
    examples: ["A part I could not play", "How I practise now", "The take I kept"],
    goals: {
      Instagram: [
        "Publish 4 carousels on one technique each",
        "Turn 6 questions I get into 3 carousels",
        "Post 1 practice breakdown a week for 4 weeks",
      ],
      YouTube: [
        "Publish 4 videos on one technique each",
        "Make 3 videos answering the questions I get",
        "Publish 1 practice breakdown a week for 4 weeks",
      ],
    },
    vocabulary: { subject: "music", audience: "self-taught players", painPoint: "practising a lot and improving slowly", win: "playing it clean for the first time" },
  },
  {
    id: OTHER_THEME,
    label: "Something else",
    blurb: "Tell us in your own words",
    examples: ["Whatever you keep getting asked about"],
    goals: {
      Instagram: [
        "Publish 4 carousels in 4 weeks",
        "Turn 6 real questions into 3 carousels",
        "Post 1 carousel a week for 4 weeks",
      ],
      YouTube: [
        "Publish 4 videos in 4 weeks",
        "Turn 6 real questions into 3 videos",
        "Publish 1 video a week for 4 weeks",
      ],
    },
    vocabulary: { subject: "your topic", audience: "people at the start of the same path", painPoint: "not knowing where to begin", win: "the first one going out" },
  },
];

export function themeById(id: string): Theme {
  return THEMES.find((theme) => theme.id === id) ?? THEMES[THEMES.length - 1];
}

/** "Gaming — for weekend players", or just "Gaming" when no detail was given. */
export function composeNiche(themeId: string, detail: string): string {
  const theme = THEMES.find((item) => item.id === themeId);
  const trimmed = detail.trim();
  if (!theme) return trimmed;
  if (theme.id === OTHER_THEME) return trimmed;
  return trimmed ? `${theme.label} — ${trimmed}` : theme.label;
}

export function starterGoals(themeId: string, platform: Platform): string[] {
  return themeById(themeId).goals[platform];
}
