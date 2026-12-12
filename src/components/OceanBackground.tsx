"use client";

import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useMotionValueEvent,
  useTransform,
  type MotionValue,
} from "motion/react";
import { useState } from "react";

import { formatDepth } from "@/lib/share";
import { MAX_DEPTH } from "@/lib/timer";

const PX_PER_M = 0.5;

const TICKS = Array.from({ length: 29 }, (_, index) => index * 250);
const TICK_LABELS = [0, 1000, 2000, 3000, 4000, 5000, 6000, 7000];

const ZONES = [
  { at: 200, label: "TWILIGHT ZONE" },
  { at: 1000, label: "MIDNIGHT ZONE" },
  { at: 4000, label: "ABYSSAL ZONE" },
  { at: 6000, label: "HADAL TRENCH" },
];

const NEAR_BUBBLES = [
  { left: "12%", size: 7, duration: 16, delay: 0 },
  { left: "26%", size: 11, duration: 22, delay: 3 },
  { left: "41%", size: 5, duration: 13, delay: 7 },
  { left: "55%", size: 9, duration: 19, delay: 1 },
  { left: "68%", size: 13, duration: 25, delay: 5 },
  { left: "82%", size: 6, duration: 15, delay: 2 },
  { left: "91%", size: 8, duration: 21, delay: 8 },
];

const MID_BUBBLES = [
  { left: "8%", size: 4, duration: 26, delay: 1 },
  { left: "19%", size: 5, duration: 31, delay: 4 },
  { left: "33%", size: 3, duration: 24, delay: 8 },
  { left: "47%", size: 5, duration: 29, delay: 2 },
  { left: "61%", size: 4, duration: 27, delay: 6 },
  { left: "74%", size: 6, duration: 33, delay: 0 },
  { left: "86%", size: 3, duration: 23, delay: 9 },
  { left: "95%", size: 5, duration: 28, delay: 5 },
];

const PLANKTON = [
  { left: "9%", top: "68%", delay: 0 },
  { left: "17%", top: "45%", delay: 1.4 },
  { left: "24%", top: "81%", delay: 2.8 },
  { left: "31%", top: "36%", delay: 0.6 },
  { left: "38%", top: "59%", delay: 3.4 },
  { left: "45%", top: "73%", delay: 1.9 },
  { left: "52%", top: "42%", delay: 4.1 },
  { left: "59%", top: "86%", delay: 0.9 },
  { left: "66%", top: "38%", delay: 2.3 },
  { left: "72%", top: "64%", delay: 3.8 },
  { left: "78%", top: "49%", delay: 1.2 },
  { left: "84%", top: "76%", delay: 4.6 },
  { left: "90%", top: "33%", delay: 2.6 },
  { left: "94%", top: "57%", delay: 0.3 },
  { left: "13%", top: "24%", delay: 4.9 },
  { left: "36%", top: "22%", delay: 3.2 },
];

const RAYS = [
  { left: "16%", rotate: 14, width: 90, delay: 0 },
  { left: "33%", rotate: 8, width: 150, delay: 2 },
  { left: "57%", rotate: -10, width: 120, delay: 1 },
  { left: "78%", rotate: 18, width: 80, delay: 3 },
];

function ramp(value: number, from: number, to: number): number {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

function LiveDepth({ value }: { value: MotionValue<number> }) {
  const [text, setText] = useState(() => formatDepth(value.get()));
  useMotionValueEvent(value, "change", (next) => setText(formatDepth(next)));
  return (
    <span className="tabular font-mono text-[10px] font-semibold text-cyan-200">
      {text}
    </span>
  );
}

export function OceanBackground({
  depth,
  isDiving = false,
}: {
  depth?: MotionValue<number>;
  isDiving?: boolean;
}) {
  const fallback = useMotionValue(0);
  const value = depth ?? fallback;
  const plungeNear = isDiving ? "ocean-plunge-near" : "";
  const plungeMid = isDiving ? "ocean-plunge-mid" : "";
  const plungeFar = isDiving ? "ocean-plunge-far" : "";

  // Zone colours (epipelagic -> mesopelagic -> bathypelagic -> abyss).
  const top = useTransform(
    value,
    [0, 200, 1000, 4000, 7000],
    ["#0ea5e9", "#0369a1", "#0f172a", "#030712", "#02040a"],
  );
  const bottom = useTransform(
    value,
    [0, 200, 1000, 4000, 7000],
    ["#0284c7", "#075985", "#020617", "#02040a", "#010206"],
  );
  const background = useMotionTemplate`linear-gradient(180deg, ${top} 0%, ${bottom} 100%)`;

  const sunlight = useTransform(value, (v) => 1 - ramp(v, 0, 900));
  const bioluminescence = useTransform(value, (v) => ramp(v, 2500, 5500));
  const rays = useTransform(value, (v) => (1 - ramp(v, 0, 900)) * 0.55);
  const nearOpacity = useTransform(value, (v) => 1 - ramp(v, 600, 1100));
  const midOpacity = useTransform(value, (v) => 1 - ramp(v, 300, 950));
  const planktonOpacity = useTransform(value, (v) => ramp(v, 800, 1600) * 0.9);
  const vignette = useTransform(
    value,
    (v) => 0.2 + Math.min(1, Math.max(0, v / MAX_DEPTH)) * 0.5,
  );

  // Ruler: translate upward with depth; current depth sits at a fixed 120px.
  const rulerY = useTransform(
    value,
    (v) => `${120 - Math.min(v, MAX_DEPTH) * PX_PER_M}px`,
  );

  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#020812]"
    >
      <motion.div className="absolute inset-0" style={{ background }} />

      <motion.div
        style={{
          opacity: sunlight,
          background:
            "radial-gradient(70% 45% at 50% -8%, rgba(186,240,255,0.55), rgba(56,189,248,0.15) 45%, transparent 70%)",
        }}
        className="absolute inset-0"
      />

      <motion.div style={{ opacity: rays }} className="absolute inset-0">
        {RAYS.map((ray) => (
          <div
            key={ray.left}
            className="ocean-ray absolute -top-1/3"
            style={{
              left: ray.left,
              width: `${ray.width}px`,
              transform: `rotate(${ray.rotate}deg)`,
              animationDelay: `${ray.delay}s`,
            }}
          />
        ))}
      </motion.div>

      <motion.div
        className={`absolute inset-0 ${plungeNear}`}
        style={{ opacity: nearOpacity }}
      >
        {NEAR_BUBBLES.map((bubble) => (
          <span
            key={`n-${bubble.left}`}
            className="ocean-bubble absolute"
            style={{
              left: bubble.left,
              width: `${bubble.size}px`,
              height: `${bubble.size}px`,
              animationDuration: `${bubble.duration}s`,
              animationDelay: `-${bubble.delay}s`,
            }}
          />
        ))}
      </motion.div>

      <motion.div
        className={`absolute inset-0 ${plungeMid}`}
        style={{ opacity: midOpacity }}
      >
        {MID_BUBBLES.map((bubble) => (
          <span
            key={`m-${bubble.left}`}
            className="ocean-bubble absolute"
            style={{
              left: bubble.left,
              width: `${bubble.size}px`,
              height: `${bubble.size}px`,
              animationDuration: `${bubble.duration}s`,
              animationDelay: `-${bubble.delay}s`,
            }}
          />
        ))}
      </motion.div>

      <motion.div
        style={{
          opacity: bioluminescence,
          background:
            "radial-gradient(90% 60% at 50% 100%, rgba(139,92,246,0.22), rgba(34,211,238,0.12) 45%, transparent 75%)",
        }}
        className="absolute inset-0"
      />
      <motion.div
        className={`absolute inset-0 ${plungeFar}`}
        style={{ opacity: planktonOpacity }}
      >
        {PLANKTON.map((speck) => (
          <span
            key={`p-${speck.left}-${speck.top}`}
            className="ocean-speck absolute"
            style={{
              left: speck.left,
              top: speck.top,
              animationDelay: `${speck.delay}s`,
            }}
          />
        ))}
      </motion.div>

      <motion.div
        style={{
          opacity: vignette,
          background:
            "radial-gradient(120% 90% at 50% 45%, transparent 40%, rgba(0,3,8,0.85) 100%)",
        }}
        className="absolute inset-0"
      />

      {/* Readability scrims: the surface zone is bright, so the header and
          footer need a dark ramp behind text. */}
      <div className="absolute inset-x-0 top-0 h-64 bg-gradient-to-b from-[#020812]/80 via-[#020812]/35 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-[#020812]/85 via-[#020812]/40 to-transparent" />

      {/* Depth ruler, left edge, only when a depth is being tracked. */}
      {depth === undefined ? null : (
        <div className="absolute left-3 top-0 hidden h-dvh w-28 overflow-hidden sm:block">
        <motion.div className="absolute left-0 top-0" style={{ y: rulerY }}>
          {TICKS.map((meter) => (
            <div
              key={meter}
              className="absolute left-0 flex items-center gap-2"
              style={{ top: `${meter * PX_PER_M}px` }}
            >
              <span
                className={`h-px ${
                  meter % 1000 === 0 ? "w-4 bg-cyan-200/40" : "w-2 bg-white/15"
                }`}
              />
              {TICK_LABELS.includes(meter) ? (
                <span className="font-mono text-[9px] text-slate-400">
                  {meter.toLocaleString("en-US")}
                </span>
              ) : null}
            </div>
          ))}

          {ZONES.map((zone) => (
            <div
              key={zone.label}
              className="absolute left-0 flex items-center gap-2"
              style={{ top: `${zone.at * PX_PER_M}px` }}
            >
              <span className="h-px w-5 bg-cyan-300/50" />
              <span className="whitespace-nowrap text-[8px] font-semibold uppercase tracking-[0.16em] text-cyan-200/70">
                {zone.at.toLocaleString("en-US")}m {zone.label}
              </span>
            </div>
          ))}
        </motion.div>

        <div className="absolute left-0 top-[120px] flex items-center gap-2">
          <span className="h-px w-5 bg-cyan-300" />
          <LiveDepth value={value} />
        </div>
      </div>
      )}
    </div>
  );
}
