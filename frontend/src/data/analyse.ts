import { PLATFORM_FORMAT_ONE, themeById } from "./themes";
import { between, headline, lowerFirst, pick, sample, seeded, words } from "./rng";
import type { Idea, IdeaAngle, IdeaSource, Platform, Profile } from "../types";

/**
 * Turning a captured thought into something usable.
 *
 * Runs locally and instantly. The output is shaped by three things — what the
 * creator wrote, their theme's vocabulary, and their platform — so two people
 * capturing the same sentence in different niches get different angles.
 */

const KINDS = [
  { key: "Observation", cue: /\b(noticed|realised|realized|saw|found|turns out|apparently)\b/i },
  { key: "Question", cue: /\?|\b(how|why|what|should i|does anyone|can you)\b/i },
  { key: "Mistake", cue: /\b(mistake|wrong|failed|messed|ruined|regret|wasted|broke)\b/i },
  { key: "Story", cue: /\b(when i|last week|yesterday|the time|i used to|years ago)\b/i },
  { key: "How-to", cue: /\b(how i|steps|guide|process|method|routine|system)\b/i },
  { key: "Opinion", cue: /\b(think|believe|hot take|unpopular|overrated|underrated)\b/i },
];

/**
 * Is there enough here to work with?
 *
 * The roadmap tells the creator their milestones are verified from real
 * activity. Typing "a" used to satisfy "save your first real observation",
 * which made that promise false at the very first step. This is a floor, not a
 * judgement — it asks for a thought, not a paragraph.
 */
export function substanceOf(text: string, hasImage: boolean): number {
  const list = words(text);
  const distinct = new Set(list.map((word) => word.toLowerCase())).size;
  const lengthScore = Math.min(55, list.length * 5.5);
  const varietyScore = Math.min(25, distinct * 2.6);
  const shapeScore = /[.!?,]/.test(text) ? 10 : 0;
  const imageScore = hasImage ? 22 : 0;
  return Math.min(100, Math.round(lengthScore + varietyScore + shapeScore + imageScore));
}

export const SUBSTANCE_FLOOR = 30;

export function substanceHint(score: number): string {
  if (score >= 65) return "Plenty to work with.";
  if (score >= SUBSTANCE_FLOOR) return "Enough to build on — a little more context would help.";
  return "Add a bit more: what happened, or what you were asked.";
}

function detectKind(text: string, random: () => number): string {
  const hit = KINDS.find((kind) => kind.cue.test(text));
  return hit ? hit.key : pick(["Observation", "Story", "Opinion"], random);
}

function buildAngles(
  title: string, kind: string, theme: ReturnType<typeof themeById>, platform: Platform, random: () => number,
): IdeaAngle[] {
  const format = PLATFORM_FORMAT_ONE[platform];
  const subject = lowerFirst(title);
  const { audience, painPoint, win } = theme.vocabulary;

  const shapes: IdeaAngle[] = [
    {
      title,
      format: platform === "YouTube" ? "Straight-to-camera explainer" : "5-slide breakdown",
      hook: pick([
        "Nobody told me this, so I'm telling you.",
        "This took me longer to work out than it should have.",
        "If you only take one thing from this, take this.",
      ], random),
      why: `Answers something ${audience} are already wondering, in your own words.`,
      effortMinutes: between(35, 60, random),
    },
    {
      title: `The mistake: ${subject}`,
      format: platform === "YouTube" ? "Story-led video" : "Story carousel",
      hook: pick([
        `I got this wrong for months before anyone said anything.`,
        `Here's the version of this I wish someone had shown me.`,
        `This is the part people skip, and it costs them.`,
      ], random),
      why: `A specific failure is more memorable than general advice, and it earns trust with ${audience}.`,
      effortMinutes: between(40, 70, random),
    },
    {
      title: `${title}, in three steps`,
      format: platform === "YouTube" ? "How-to with on-screen steps" : "Step-by-step carousel",
      hook: pick([
        "Three steps. The second one is the one people skip.",
        "You can do this in the time it takes to make coffee.",
        `From ${painPoint} to ${win}, in three moves.`,
      ], random),
      why: "A concrete process is the most saved and shared format on both platforms.",
      effortMinutes: between(30, 55, random),
    },
  ];

  if (kind === "Question") {
    shapes[0] = {
      ...shapes[0],
      title: `Answering: ${subject}`,
      why: `You were actually asked this. That makes it real, and ${audience} will have asked it too.`,
    };
  }
  return shapes.map((angle) => ({ ...angle, format: angle.format.replace("{format}", format) }));
}

export function analyseIdea(
  text: string, image: string | null, profile: Profile, source: IdeaSource = "creator",
): Omit<Idea, "id" | "createdAt" | "status" | "chosenAngle" | "pieceId"> {
  const theme = themeById(profile.theme);
  const random = seeded(`${text}|${profile.theme}|${profile.platform}`);
  const title = headline(text) || `A thought about ${theme.vocabulary.subject}`;
  const kind = detectKind(text, random);
  const themeTags = sample(
    [
      `From your notes`,
      theme.label,
      kind === "Question" ? "Answers a real question" : "Beginner-friendly",
      `For ${theme.vocabulary.audience}`,
      image ? "Has a visual" : "Quick to make",
    ],
    3,
    random,
  );

  return {
    text,
    image,
    source,
    title,
    summary: pick([
      `Something you have already said out loud once — usually the sign it is worth posting.`,
      `A specific moment beats a general tip. This has one.`,
      `You know this first-hand, which most accounts covering it do not.`,
    ], random),
    kind,
    themes: themeTags,
    angles: buildAngles(title, kind, theme, profile.platform, random),
    substance: substanceOf(text, Boolean(image)),
  };
}
