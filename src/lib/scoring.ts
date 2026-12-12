import type { TierCounts } from "@/types/game";

/**
 * Target share of a prompt's answer pool, most-viewed first.
 * Sums to 1.
 */
export const TIER_SHARES = [0.15, 0.15, 0.25, 0.25, 0.12, 0.08] as const;

/**
 * Split `total` items across `shares` using the largest-remainder method.
 * Deterministic: ties on the fractional part go to the earlier tier.
 */
export function largestRemainder(
  total: number,
  shares: readonly number[],
): number[] {
  const quotas = shares.map((share) => total * share);
  const seats = quotas.map((quota) => Math.floor(quota));
  let left =
    total - seats.reduce((sum, seat) => sum + seat, 0);

  const order = quotas
    .map((quota, index) => ({ index, remainder: quota - Math.floor(quota) }))
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index);

  for (const { index } of order) {
    if (left <= 0) break;
    seats[index] = (seats[index] ?? 0) + 1;
    left -= 1;
  }

  return seats;
}

/**
 * Integer headcounts per tier for a pool of `poolSize` answers.
 * Guarantees at least one answer in every tier once the pool is large enough
 * to fill all six (n >= 6).
 */
export function allocateTiers(poolSize: number): TierCounts {
  if (poolSize <= 0) return [0, 0, 0, 0, 0, 0];

  const counts = largestRemainder(poolSize, TIER_SHARES);

  if (poolSize >= 6) {
    for (let i = 0; i < counts.length; i += 1) {
      if ((counts[i] ?? 0) > 0) continue;
      const donor = counts.indexOf(Math.max(...counts));
      counts[donor] = (counts[donor] ?? 0) - 1;
      counts[i] = 1;
    }
  }

  return [
    counts[0] ?? 0,
    counts[1] ?? 0,
    counts[2] ?? 0,
    counts[3] ?? 0,
    counts[4] ?? 0,
    counts[5] ?? 0,
  ];
}

/**
 * The point value of every rank, in rank order (0 = most viewed).
 * `poolSize` answers produce `poolSize` point values.
 */
export function pointsForPool(poolSize: number): number[] {
  const counts = allocateTiers(poolSize);
  const points: number[] = [];
  const values = [10, 15, 30, 60, 85, 100] as const;
  for (let tier = 0; tier < counts.length; tier += 1) {
    const count = counts[tier] ?? 0;
    const value = values[tier] ?? 100;
    for (let i = 0; i < count; i += 1) points.push(value);
  }
  return points;
}
