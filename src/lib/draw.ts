import { mulberry32, shuffle } from "@/lib/seed";
import { QUESTIONS_PER_DIVE } from "@/lib/timer";
import type { Prompt } from "@/types/game";

/**
 * The dive is deliberately educational: two medium prompts (a school, field or
 * concept family) and the rest easy generic ones. Hard prompts — named awards,
 * institutions, single-concept proponents — stay in the pool but are not part
 * of the normal composition.
 */
export const DIVE_QUOTA = { hard: 0, medium: 2 } as const;

export interface DiveQuota {
  hard?: number;
  medium?: number;
  exclude?: ReadonlySet<string>;
  size?: number;
}

/**
 * Draw a dive with exact quotas for hard and medium prompts.
 *
 * The remaining slots are filled with *easy* generic prompts first — that is
 * the "less trivia, more educational" rule: two medium prompts are guaranteed,
 * hard prompts are budgeted, and everything else stays broad.
 *
 * Deterministic for a given seed, so a daily is identical on every device. If
 * `exclude` leaves too small a pool for a full dive, the exclusion is dropped
 * rather than failing the run.
 */
export function drawDive(
  prompts: readonly Prompt[],
  seed: number,
  quota: DiveQuota = {},
): Prompt[] {
  const size = quota.size ?? QUESTIONS_PER_DIVE;
  if (prompts.length === 0) return [];
  if (prompts.length <= size) return [...prompts];

  const exclude = quota.exclude ?? new Set<string>();
  const random = mulberry32(seed);
  const shuffled = shuffle(prompts, random);
  const usable = shuffled.filter((prompt) => !exclude.has(prompt.id));

  if (usable.length < size) {
    return drawDive(prompts, seed, { ...quota, exclude: new Set() });
  }

  const hard = usable.filter((prompt) => prompt.difficulty === "hard");
  const medium = usable.filter((prompt) => prompt.difficulty === "medium");
  const easy = usable.filter((prompt) => prompt.difficulty === "easy");

  const hardQuota = Math.min(Math.max(0, quota.hard ?? 0), hard.length);
  const mediumQuota = Math.min(Math.max(0, quota.medium ?? 0), medium.length);

  const picked: Prompt[] = [
    ...hard.slice(0, hardQuota),
    ...medium.slice(0, mediumQuota),
  ];

  for (const prompt of easy) {
    if (picked.length >= size) break;
    picked.push(prompt);
  }
  for (const prompt of medium) {
    if (picked.length >= size) break;
    if (!picked.includes(prompt)) picked.push(prompt);
  }
  for (const prompt of hard) {
    if (picked.length >= size) break;
    if (!picked.includes(prompt)) picked.push(prompt);
  }

  return shuffle(picked, random).slice(0, size);
}
