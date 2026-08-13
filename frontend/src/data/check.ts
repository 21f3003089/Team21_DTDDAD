import { themeById } from "./themes";
import { pick, seeded, words } from "./rng";
import type { CheckDimension, Piece, PrePublishResult, Profile } from "../types";

/**
 * The pre-publish check.
 *
 * Unlike the practice scorer, most of this is *genuinely measured* from the
 * draft — length, opening strength, question marks, hedging, unverified
 * numbers. That matters for a prototype: the check has to react to what the
 * creator actually typed, or the first person to paste nonsense into it will
 * see straight through the demo.
 *
 * It never predicts performance. The research was explicit that promising reach
 * is the one thing a tool like this must not do, so every verdict is about the
 * draft in front of it.
 */

const HEDGES = /\b(maybe|kind of|sort of|i guess|probably|just wanted|a bit|somewhat)\b/gi;
const NUMBERS = /\b\d+(\.\d+)?\s?(%|percent|x|times|k|m|million|billion|rs|₹|\$)\b/gi;
const WEAK_OPENERS = /^(hi|hey|hello|so|okay|ok|today i|in this|welcome)\b/i;

function dimension(score: number, verdict: string, fix: string | null): CheckDimension {
  return { score: Math.max(0, Math.min(100, Math.round(score))), verdict, fix };
}

export function runCheck(draft: string, piece: Piece, profile: Profile): PrePublishResult {
  const theme = themeById(profile.theme);
  const random = seeded(`${piece.id}|${draft.length}`);
  const list = words(draft);
  const wordCount = list.length;
  const lines = draft.split(/\n+/).map((line) => line.trim()).filter(Boolean);
  const opening = lines[0] ?? "";

  /* --- hook: measured from the actual first line ------------------------- */
  const weakOpen = WEAK_OPENERS.test(opening);
  const openingWords = words(opening).length;
  const hookScore =
    (weakOpen ? 44 : 78) + (openingWords > 0 && openingWords <= 14 ? 12 : -6) + (/[?!]/.test(opening) ? 6 : 0);
  const hook = dimension(
    hookScore,
    weakOpen
      ? "Your first line warms up instead of starting."
      : openingWords > 18
        ? "The opening is doing too much at once."
        : "Specific and quick. The first line earns the second.",
    weakOpen ? `Cut the greeting. Start on “${words(opening).slice(2, 9).join(" ") || "the surprising part"}”.` : null,
  );

  /* --- clarity: length, structure, hedging -------------------------------- */
  const hedgeCount = (draft.match(HEDGES) ?? []).length;
  const thin = wordCount < 60;
  const clarityScore = (thin ? 42 : 84) - hedgeCount * 6 + (lines.length >= 3 ? 6 : -4);
  const clarity = dimension(
    clarityScore,
    thin
      ? "The draft stops before it delivers what the opening promises."
      : hedgeCount > 2
        ? `${hedgeCount} hedging phrases are softening your point.`
        : "Each step follows the last without a gap.",
    thin ? "Add the middle: what you did, and what changed." : hedgeCount > 2 ? "Delete the hedges. You know this." : null,
  );

  /* --- audience fit: does it speak to anyone in particular? --------------- */
  const addressesReader = /\b(you|your|you're|yourself)\b/i.test(draft);
  const fitScore = (addressesReader ? 84 : 58) + (wordCount > 90 ? 6 : 0);
  const audienceFit = dimension(
    fitScore,
    addressesReader
      ? `Speaks directly to ${theme.vocabulary.audience}.`
      : "Reads like notes to yourself rather than to a reader.",
    addressesReader ? null : `Name the reader once: “if you're ${theme.vocabulary.painPoint}…”.`,
  );

  /* --- caption: is there an invitation to reply? -------------------------- */
  const asksSomething = /\?/.test(draft);
  const hasClose = lines.length > 1 && words(lines[lines.length - 1]).length <= 25;
  const captionScore = (asksSomething ? 82 : 54) + (hasClose ? 8 : -4);
  const caption = dimension(
    captionScore,
    asksSomething ? "Ends with a question, which invites replies." : "No question, so there is nothing to reply to.",
    asksSomething ? null : "Close with one question people can answer in four words.",
  );

  /* --- claims: flag anything that needs a source -------------------------- */
  const figures = draft.match(NUMBERS) ?? [];
  const claims = dimension(
    figures.length ? 62 : 90,
    figures.length
      ? `${figures.length} figure${figures.length === 1 ? "" : "s"} to verify: ${figures.slice(0, 3).join(", ")}.`
      : "No unverified figures or claims.",
    figures.length ? "Check these against a primary source, or say where they came from." : null,
  );

  const dimensions = [hook, clarity, audienceFit, caption, claims];
  const overall = Math.round(dimensions.reduce((sum, item) => sum + item.score, 0) / dimensions.length);

  return {
    overall,
    // Ready is a floor on the weakest dimension too: a strong average must not
    // hide one badly broken part.
    ready: overall >= 70 && Math.min(...dimensions.map((item) => item.score)) >= 50,
    hook, clarity, audienceFit, caption, claims,
    suggestedOpening: weakOpen
      ? pick([
          `“I got this wrong for months before anyone told me.”`,
          `“Nobody explains this bit, so here it is.”`,
          `“This is the part people skip, and it costs them.”`,
        ], random)
      : "",
    safetyNote: figures.length
      ? "Verify any figures against a primary source before posting."
      : "Nothing here needs a source check.",
  };
}
