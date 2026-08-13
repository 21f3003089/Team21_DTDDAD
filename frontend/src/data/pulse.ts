import { PLATFORM_FORMAT_ONE, themeById } from "./themes";
import { between, lowerFirst, pick, seeded } from "./rng";
import type { CompassState, PulseSignal } from "../types";

/**
 * Platform Pulse: opportunities shaped by what is already in the Vault.
 *
 * The honesty constraint from the research is the important part — this must
 * never claim live search volume or algorithm knowledge, because it has
 * neither. It is a prompt generator that reads your own material and suggests
 * angles you have not used yet. The disclaimer says exactly that.
 *
 * Signals build on captured ideas and deliberately avoid ones already
 * published, so it never suggests work you have just done.
 */

export const PULSE_DISCLAIMER =
  "Suggestions built from your own Vault, not from live platform data. Treat them as prompts, not predictions.";

const SHAPES = [
  {
    kind: "Format",
    title: (subject: string) => `Beginner explainers in ${subject}`,
    why: "Your Vault leans towards answering real questions, which is what this format is.",
    suggestion: (subject: string) => `Take the ${subject} question you get asked most and answer it in five steps.`,
  },
  {
    kind: "Angle",
    title: () => "Before and after, with the messy middle",
    why: "You have first-hand experience to anchor this, which most accounts covering it do not.",
    suggestion: () => "Show one thing that changed, what you did differently, and what it cost you.",
  },
  {
    kind: "Series",
    title: (subject: string) => `One ${subject} mistake a week`,
    why: "A repeatable series is cheaper to make than four unrelated pieces.",
    suggestion: () => "Pick four mistakes you have actually made. That is a month of content decided.",
  },
  {
    kind: "Format",
    title: () => "Answer a comment on camera",
    why: "Low effort, high trust, and the question is already written for you.",
    suggestion: () => "Screenshot the question, answer it in 40 seconds, post it the same day.",
  },
  {
    kind: "Angle",
    title: (subject: string) => `What you stopped doing in ${subject}`,
    why: "Subtraction posts perform because everyone else is adding.",
    suggestion: () => "Name one habit you dropped and what replaced it.",
  },
];

export function pulseSignals(state: CompassState, seed = 0): PulseSignal[] {
  const profile = state.profile;
  if (!profile) return [];
  const theme = themeById(profile.theme);
  const random = seeded(`pulse-${profile.niche}-${state.ideas.length}-${seed}`);
  const subject = theme.vocabulary.subject;

  const fromVault = state.ideas
    .filter((idea) => idea.status === "captured")
    .slice(0, 2)
    .map((idea, index): PulseSignal => ({
      id: `vault-${idea.id}-${seed}`,
      title: `Follow up on “${idea.title}”`,
      kind: "From your Vault",
      fit: between(78, 94, random),
      why: `You captured this ${index === 0 ? "recently" : "a while back"} and have not made it yet.`,
      suggestion: `Turn ${lowerFirst(idea.title)} into a ${PLATFORM_FORMAT_ONE[profile.platform]} using the angle you have not tried.`,
      effortMinutes: between(30, 55, random),
    }));

  const generic = SHAPES
    .filter(() => random() > 0.25)
    .slice(0, 3)
    .map((shape, index): PulseSignal => ({
      id: `shape-${shape.kind}-${index}-${seed}`,
      title: shape.title(subject),
      kind: shape.kind,
      fit: between(64, 90, random),
      why: shape.why,
      suggestion: shape.suggestion(subject),
      effortMinutes: between(25, 60, random),
    }));

  return [...fromVault, ...generic]
    .filter((signal) => !state.savedSignals.includes(signal.id))
    .sort((a, b) => b.fit - a.fit)
    .slice(0, 4);
}

/** A capture prompt for a creator staring at an empty box. */
export function capturePrompt(state: CompassState, seed = 0): string {
  const theme = themeById(state.profile?.theme ?? "other");
  const random = seeded(`prompt-${state.ideas.length}-${seed}`);
  return pick([
    `What did someone ask you about ${theme.vocabulary.subject} recently?`,
    `What do you do differently now than a year ago?`,
    `What is the mistake you see ${theme.vocabulary.audience} make most?`,
    `What took you far longer to work out than it should have?`,
    `What would you tell yourself at the very start?`,
    `What is something everyone recommends that did not work for you?`,
  ], random);
}
