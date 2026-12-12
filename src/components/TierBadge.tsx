import { TierIcon } from "@/components/TierIcon";
import { TIER_LABELS, tierColor } from "@/lib/tiers";
import type { TierIndex } from "@/types/game";

export function TierBadge({
  tier,
  points,
}: {
  tier: TierIndex;
  points?: number;
}) {
  const color = tierColor(tier);
  return (
    <span
      className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em]"
      style={{
        borderColor: `${color}66`,
        color,
        backgroundColor: `${color}14`,
        boxShadow: tier >= 4 ? `0 0 18px ${color}33` : undefined,
      }}
    >
      <TierIcon tier={tier} size={13} />
      {TIER_LABELS[tier]}
      {points === undefined ? null : (
        <span className="tabular opacity-80">{points} pts</span>
      )}
    </span>
  );
}
