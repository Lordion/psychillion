/**
 * Deterministic pseudo-randomness. No `Math.random()` anywhere in the app:
 * a dive must be reproducible from (date, poolVersion, run seed).
 */

export function fnv1a32(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    const a = out[i] as T;
    const b = out[j] as T;
    out[i] = b;
    out[j] = a;
  }
  return out;
}

/** The seed for a daily dive: stable for a given date and pool version. */
export function dailySeed(date: string, poolVersion: number): number {
  return fnv1a32(`${date}:${poolVersion}`);
}

/** The shuffled prompt order for one run cycle. */
export function cycleDeck(
  promptIds: readonly string[],
  seed: number,
  cycle: number,
): string[] {
  return shuffle(promptIds, mulberry32(fnv1a32(`${seed}:${cycle}`)));
}

/** Pick `count` distinct ids starting at `cursor`, wrapping into the next cycle. */
export function pickPrompts(
  deck: readonly string[],
  cursor: number,
  count: number,
): string[] {
  const out: string[] = [];
  const used = new Set<string>();
  for (let offset = 0; out.length < count; offset += 1) {
    const id = deck[(cursor + offset) % deck.length];
    if (id === undefined) break;
    if (used.has(id)) continue;
    used.add(id);
    out.push(id);
  }
  return out;
}
