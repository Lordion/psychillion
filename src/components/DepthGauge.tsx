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

/**
 * Vertical descent rail. The fill and the marker run on the same spring as the
 * gauge and the background, so a 1,000 m answer reads as a real drop.
 */
export function DepthRail({
  depth,
  maxDepth,
}: {
  depth: MotionValue<number>;
  maxDepth: number;
}) {
  const fill = useTransform(depth, (value) => `${percent(value, maxDepth)}%`);
  const markerTop = useTransform(
    depth,
    (value) => `calc(${percent(value, maxDepth)}% - 4px)`,
  );

  return (
    <div
      aria-hidden
      className="pointer-events-none fixed left-4 top-1/2 z-0 hidden h-[58vh] w-px -translate-y-1/2 bg-white/10 sm:block"
    >
      <motion.div
        className="absolute left-0 top-0 w-px bg-gradient-to-b from-cyan-300/80 via-sky-400/50 to-fuchsia-400/60"
        style={{ height: fill }}
      />
      {MARKERS.map((marker) => (
        <div
          key={marker}
          className="absolute -left-1 flex items-center gap-2"
          style={{ top: `${(marker / maxDepth) * 100}%` }}
        >
          <span className="h-px w-2 bg-white/25" />
          <span className="font-mono text-[9px] text-slate-500">
            {marker.toLocaleString("en-US")}
          </span>
        </div>
      ))}
      <motion.div
        className="absolute -left-[3px] h-2 w-2 rounded-full bg-cyan-300 shadow-[0_0_14px_#22d3ee]"
        style={{ top: markerTop }}
      />
    </div>
  );
}
