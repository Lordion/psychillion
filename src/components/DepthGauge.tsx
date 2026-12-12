"use client";

import {
  motion,
  useMotionValueEvent,
  useTransform,
  type MotionValue,
} from "motion/react";
import { useState } from "react";

import { formatDepth } from "@/lib/share";

const MARKERS = [0, 1000, 3000, 7000];

function percent(value: number, maxDepth: number): number {
  return Math.min(100, Math.max(0, (value / maxDepth) * 100));
}

/**
 * Vertical descent meter. The fill runs on the same spring as the background
 * and the depth number, so a 1,000 m answer reads as one continuous drop.
 */

function AnimatedDepth({ value }: { value: MotionValue<number> }) {
  const [text, setText] = useState(() => formatDepth(value.get()));
  useMotionValueEvent(value, "change", (next) => setText(formatDepth(next)));
  return (
    <span className="tabular text-lg font-semibold text-cyan-200">{text}</span>
  );
}

export function DepthGauge({
  depth,
  maxDepth,
}: {
  depth: MotionValue<number>;
  maxDepth: number;
}) {
  const width = useTransform(depth, (value) => `${percent(value, maxDepth)}%`);

  return (
    <div className="w-full">
      <div className="flex items-baseline justify-between">
        <span className="text-[10px] uppercase tracking-[0.28em] text-slate-400">
          Depth
        </span>
        <AnimatedDepth value={depth} />
      </div>

      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
        <motion.div
          className="h-full rounded-full bg-gradient-to-r from-cyan-300 via-sky-400 to-fuchsia-400 shadow-[0_0_16px_rgba(34,211,238,0.45)]"
          style={{ width }}
        />
      </div>

      <div className="mt-1 flex justify-between font-mono text-[10px] text-slate-500">
        {MARKERS.map((marker) => (
          <span key={marker}>{marker.toLocaleString("en-US")} m</span>
        ))}
      </div>
    </div>
  );
}
