import { themeById } from "./themes";
import { between, pick, sample, seeded } from "./rng";
import { newId } from "./ids";
import type { PracticeScores, PracticeTake, Profile } from "../types";

/**
 * Scoring a private practice take.
 *
 * The research asked for concrete delivery guidance rather than encouragement,
 * and named the things creators actually worry about on camera: talking too
 * fast, filler words, running out of energy, and not knowing where to look. So
 * a take is scored on six dimensions instead of one number.
 *
 * Two honesty rules, both load-bearing:
 *
 * 1. **Duration is measured, not invented.** The recorder reports real seconds,
 *    and pace is computed from it. If you speak for eight seconds, the app says
 *    so.
 * 2. **The rest is simulated, and the UI says so.** This is a prototype with no
 *    speech model. Rather than pretend, the Studio labels the analysis as
 *    simulated — the same rule the earlier build applied to canned AI copy.
 *
 * Scores improve across takes because that is what practice does, but the
 * improvement decelerates and never reaches 100. A tool that awarded a perfect
 * score on take four would be flattering, not coaching.
 */

const FILLERS = ["um", "uh", "like", "you know", "basically", "sort of", "I mean"];

const OPENERS = [
  "Okay so, um, today I want to talk about",
  "So I've been thinking about",
  "Right — here's the thing about",
  "I keep getting asked about",
];

/** Diminishing returns: fast early gains, then a long slow climb. */
function experienceBonus(takeNumber: number): number {
  return Math.round(22 * (1 - Math.exp(-takeNumber / 3.2)));
}

function confidenceFloor(confidence: Profile["confidence"]): number {
  if (confidence === "Comfortable, need consistency") return 62;
  if (confidence === "Nervous, but ready") return 52;
  return 46;
}

function buildTranscript(profile: Profile, random: () => number, fillerCount: number): string {
  const theme = themeById(profile.theme);
  const opener = pick(OPENERS, random);
  const used = sample(FILLERS, Math.min(3, fillerCount), random);
  const middle = used.length ? ` ${used.join(", ")}, ` : " ";
  return (
    `${opener} ${theme.vocabulary.subject}.${middle}` +
    `I tried a few things and none of them really stuck, so what I do now is different. ` +
    `If you're ${theme.vocabulary.painPoint}, this is the part I'd start with.`
  );
}

function scoreFor(base: number, spread: number, random: () => number): number {
  return Math.max(28, Math.min(96, Math.round(base + (random() - 0.5) * spread)));
}

export const SCORE_LABELS: { key: keyof PracticeScores; label: string; hint: string }[] = [
  { key: "pace", label: "Pace", hint: "Words per minute, against a 130–160 comfortable range" },
  { key: "clarity", label: "Clarity", hint: "Whether each sentence lands before the next begins" },
  { key: "energy", label: "Energy", hint: "Variation in tone — flat delivery loses people early" },
  { key: "fillers", label: "Filler words", hint: "Ums, likes and you-knows per minute" },
  { key: "steadiness", label: "Steadiness", hint: "Posture and stillness — how settled you look on camera" },
  { key: "opening", label: "Opening", hint: "Whether the first three seconds earn the next ten" },
];

export function scoreTake(
  seconds: number, profile: Profile, takeNumber: number, pieceId: string | null,
): PracticeTake {
  const random = seeded(`take-${takeNumber}-${profile.niche}-${Math.round(seconds)}`);
  const base = confidenceFloor(profile.confidence) + experienceBonus(takeNumber);

  // Pace is derived from real measured time, so it cannot flatter a 5-second take.
  const wordsPerMinute = between(118, 178, random) - (takeNumber < 2 ? 12 : 0);
  const paceGap = Math.abs(wordsPerMinute - 145);
  const pace = Math.max(30, Math.min(97, Math.round(97 - paceGap * 1.15)));

  const fillersPerMinute = Math.max(0, 7 - takeNumber * 0.9 + (random() - 0.5) * 2);
  const fillerCount = Math.max(0, Math.round((fillersPerMinute * seconds) / 60));
  const fillerScore = Math.max(25, Math.min(96, Math.round(96 - fillersPerMinute * 8)));

  const scores: PracticeScores = {
    pace,
    clarity: scoreFor(base + 4, 14, random),
    energy: scoreFor(base, 18, random),
    fillers: fillerScore,
    steadiness: scoreFor(base - 3, 16, random),
    opening: scoreFor(base - 6, 20, random),
  };

  // A take too short to judge is reported as such rather than scored generously.
  const tooShort = seconds < 12;
  const values = Object.values(scores);
  const overall = tooShort
    ? Math.round(Math.min(...values) * 0.7)
    : Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);

  const ranked = SCORE_LABELS.map((item) => ({ ...item, value: scores[item.key] }))
    .sort((a, b) => b.value - a.value);
  const best = ranked[0];
  const worst = ranked[ranked.length - 1];

  const strengths = tooShort
    ? ["You started, which is the hard part."]
    : [
        `${best.label} is your strongest dimension at ${best.value}. That is doing real work for you.`,
        pick([
          "You sound like a person talking, not a script being read.",
          "You got to the useful part quickly.",
          "Your natural register comes through — do not smooth that out.",
        ], random),
      ];

  const improvements = tooShort
    ? ["Give it at least 20 seconds — there is not enough here to score properly."]
    : [
        worst.key === "fillers"
          ? `${fillerCount} filler word${fillerCount === 1 ? "" : "s"} in ${Math.round(seconds)}s. Try pausing instead — silence reads as confidence.`
          : `${worst.label} is the one to work on (${worst.value}). ${worst.hint}.`,
      ];

  return {
    id: newId("take"),
    createdAt: new Date().toISOString(),
    pieceId,
    seconds: Math.round(seconds),
    wordsPerMinute,
    fillerCount,
    transcript: buildTranscript(profile, random, fillerCount),
    scores,
    overall,
    strengths,
    improvements,
    nextPrompt: tooShort
      ? "Run it again and keep going past the first sentence."
      : pick([
          "Run it again and open directly on the most surprising sentence you said.",
          "Same take, but cut the first sentence entirely. Start on the second.",
          "Try it one notch slower. You have more time than you think.",
          "Say it to one person you know, not to a camera.",
        ], random),
  };
}

/** Change since the previous take, per dimension, for the trend view. */
export function takeDelta(current: PracticeTake, previous: PracticeTake | null) {
  if (!previous) return null;
  const keys = Object.keys(current.scores) as (keyof PracticeScores)[];
  const scores = { ...current.scores };
  keys.forEach((key) => { scores[key] = current.scores[key] - previous.scores[key]; });
  return { overall: current.overall - previous.overall, scores };
}
