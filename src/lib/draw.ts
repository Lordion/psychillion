import { fnv1a32, mulberry32, shuffle } from "@/lib/seed";
import { QUESTIONS_PER_DIVE } from "@/lib/timer";
import type { Prompt } from "@/types/game";

/**
 * Endless stages flip a seeded coin: half include one hard prompt, half include
 * none. The cap is one per stage (the design ceiling is two).
 */
export function hardCountForStage(seed: number, stage: number): 0 | 1 {
  const random = mulberry32(fnv1a32(`${seed}:stage:${stage}`));
  return random() < 0.5 ? 1 : 0;
}

/**
 * Draw a dive of `size` prompts with an exact hard-prompt quota.
 *
 * - `hardCount` is honoured exactly when enough hard prompts exist.
 * - `exclude` keeps prompts from repeating inside a run; if the remaining pool
 *   is too small for a full dive, the exclusion is dropped rather than failing.
 * - Deterministic for a given seed, so a daily is identical on every device.
 */
export function drawDive(
  prompts: readonly Prompt[],
  seed: number,
  hardCount: number,
  exclude: ReadonlySet<string> = new Set(),
  size: number = QUESTIONS_PER_DIVE,
): Prompt[] {
  if (prompts.length === 0) return [];

  if (prompts.length <= size) {
    return [...prompts];
  }

  const random = mulberry32(seed);
  const shuffled = shuffle(prompts, random);
  const usable = shuffled.filter((prompt) => !exclude.has(prompt.id));

  if (usable.length < size) {
    return drawDive(prompts, seed, hardCount, new Set(), size);
  }

  const hard = usable.filter((prompt) => prompt.difficulty === "hard");
  const rest = usable.filter((prompt) => prompt.difficulty !== "hard");
  const quota = Math.min(Math.max(0, hardCount), hard.length);

  const picked: Prompt[] = hard.slice(0, quota);
  for (const prompt of rest) {
    if (picked.length >= size) break;
    picked.push(prompt);
  }
  for (const prompt of hard) {
    if (picked.length >= size) break;
    if (!picked.includes(prompt)) picked.push(prompt);
  }

  return shuffle(picked, random).slice(0, size);
}
