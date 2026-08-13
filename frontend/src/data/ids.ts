/**
 * Id generation.
 *
 * A counter rather than `Math.random()` so ids are stable within a session and
 * readable in the store — `piece_7` says more in a devtools dump than a uuid,
 * and this prototype is meant to be looked inside.
 */
let counter = Number(localStorage.getItem("compass:id-counter") ?? 0);

export function newId(prefix: string): string {
  counter += 1;
  localStorage.setItem("compass:id-counter", String(counter));
  return `${prefix}_${counter}`;
}
