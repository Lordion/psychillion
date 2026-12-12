import type { TierCounts, TierIndex } from "@/types/game";

export const TIER_POINTS: TierCounts = [10, 15, 30, 60, 85, 100];

export const TIER_LABELS = [
  "Plankton",
  "Too Clever",
  "Schooler",
  "Rare",
  "Deep Cut",
  "One in a Krillion",
] as const;

export const TIER_EMOJI = ["🫧", "🐠", "🐟", "🦑", "🦈", "🐋"] as const;

export const TIER_COLORS = [
  "#94a3b8",
  "#7dd3fc",
  "#38bdf8",
  "#6366f1",
  "#22d3ee",
  "#f472b6",
] as const;

export const MISS_EMOJI = "⬛";

export function tierOfRank(rank: number, counts: TierCounts): TierIndex {
  let seen = 0;
  for (let i = 0; i < counts.length; i += 1) {
    const count = counts[i] ?? 0;
    seen += count;
    if (rank < seen) return i as TierIndex;
  }
  return 5;
}

export function pointsOfRank(rank: number, counts: TierCounts): number {
  const tier = tierOfRank(rank, counts);
  return TIER_POINTS[tier];
}

export function tierLabel(tier: TierIndex): string {
  return TIER_LABELS[tier];
}

export function tierColor(tier: TierIndex): string {
  return TIER_COLORS[tier];
}

export function tierEmoji(tier: TierIndex): string {
  return TIER_EMOJI[tier];
}
