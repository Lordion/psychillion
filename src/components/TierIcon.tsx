import { Brain, Crown, Gem, GraduationCap, Sparkles, Waves } from "lucide-react";

import type { TierIndex } from "@/types/game";

const ICONS = [Sparkles, Brain, GraduationCap, Gem, Waves, Crown] as const;

export function TierIcon({
  tier,
  size = 14,
  className,
}: {
  tier: TierIndex;
  size?: number;
  className?: string;
}) {
  const Icon = ICONS[tier];
  return <Icon aria-hidden size={size} strokeWidth={2} className={className} />;
}
