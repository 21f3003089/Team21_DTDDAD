/**
 * Deterministic pseudo-randomness.
 *
 * Everything the app "generates" is produced here rather than fetched, and it
 * has to be *stable*: the same idea must analyse the same way on every render,
 * or React re-renders would quietly reshuffle the creator's content under them.
 * So no `Math.random()` anywhere — every generator seeds from its own input.
 *
 * The variety still has to feel real. Seeding from the input text means two
 * different ideas get genuinely different angles, while the same idea is
 * identical forever.
 */

/** FNV-1a. Small, fast, and well spread for short strings. */
export function hash(input: string): number {
  let value = 2166136261;
  for (let index = 0; index < input.length; index += 1) {
    value ^= input.charCodeAt(index);
    value = Math.imul(value, 16777619);
  }
  return value >>> 0;
}

/** A mulberry32 generator: tiny, and good enough for choosing phrasings. */
export function seeded(seed: string | number) {
  let state = (typeof seed === "string" ? hash(seed) : seed) >>> 0;
  return function next(): number {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pick<T>(items: readonly T[], random: () => number): T {
  return items[Math.floor(random() * items.length) % items.length];
}

/** `count` distinct items, or as many as exist. */
export function sample<T>(items: readonly T[], count: number, random: () => number): T[] {
  const pool = [...items];
  const out: T[] = [];
  while (pool.length && out.length < count) {
    out.push(pool.splice(Math.floor(random() * pool.length), 1)[0]);
  }
  return out;
}

export function between(min: number, max: number, random: () => number): number {
  return Math.round(min + random() * (max - min));
}

/* ------------------------------------------------------------- text ------- */

export function sentenceCase(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return "";
  return trimmed[0].toUpperCase() + trimmed.slice(1);
}

export function words(input: string): string[] {
  return input.trim().split(/\s+/).filter(Boolean);
}

/** First sentence, trimmed to a usable title length without cutting mid-word. */
export function headline(input: string, limit = 68): string {
  const first = input.trim().split(/(?<=[.!?])\s/)[0] ?? input.trim();
  const clean = first.replace(/\s+/g, " ").replace(/[.,;:]+$/, "");
  if (clean.length <= limit) return sentenceCase(clean);
  const cut = clean.slice(0, limit);
  return sentenceCase(cut.slice(0, cut.lastIndexOf(" ")) + "…");
}

/** Lowercase the first letter so a title can be embedded mid-sentence. */
export function lowerFirst(input: string): string {
  return input ? input[0].toLowerCase() + input.slice(1) : input;
}
