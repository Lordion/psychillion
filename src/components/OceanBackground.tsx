"use client";

import { motion, useMotionValue, useTransform, type MotionValue } from "motion/react";

import { MAX_DEPTH } from "@/lib/timer";

function ramp(value: number, from: number, to: number): number {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

const BUBBLES = [
  { left: "12%", size: 6, duration: 18, delay: 0 },
  { left: "22%", size: 10, duration: 24, delay: 3 },
  { left: "31%", size: 5, duration: 15, delay: 7 },
  { left: "44%", size: 8, duration: 21, delay: 1 },
  { left: "53%", size: 4, duration: 13, delay: 9 },
  { left: "61%", size: 12, duration: 27, delay: 5 },
  { left: "72%", size: 6, duration: 17, delay: 2 },
  { left: "81%", size: 9, duration: 23, delay: 8 },
  { left: "89%", size: 5, duration: 16, delay: 4 },
  { left: "17%", size: 4, duration: 12, delay: 6 },
  { left: "38%", size: 7, duration: 20, delay: 11 },
  { left: "67%", size: 5, duration: 14, delay: 10 },
];

const SPECKS = [
  { left: "8%", top: "62%", delay: 0 },
  { left: "16%", top: "41%", delay: 1.4 },
  { left: "23%", top: "78%", delay: 2.8 },
  { left: "29%", top: "33%", delay: 0.6 },
  { left: "36%", top: "55%", delay: 3.4 },
  { left: "42%", top: "71%", delay: 1.9 },
  { left: "48%", top: "44%", delay: 4.1 },
  { left: "55%", top: "83%", delay: 0.9 },
  { left: "61%", top: "38%", delay: 2.3 },
  { left: "67%", top: "66%", delay: 3.8 },
  { left: "73%", top: "49%", delay: 1.2 },
  { left: "79%", top: "74%", delay: 4.6 },
  { left: "85%", top: "31%", delay: 2.6 },
  { left: "91%", top: "58%", delay: 0.3 },
  { left: "94%", top: "81%", delay: 3.1 },
  { left: "12%", top: "22%", delay: 4.9 },
];

const RAYS = [
  { left: "18%", rotate: 14, width: 90, delay: 0 },
  { left: "34%", rotate: 8, width: 140, delay: 2 },
  { left: "58%", rotate: -10, width: 120, delay: 1 },
  { left: "76%", rotate: 18, width: 80, delay: 3 },
];

/**
 * Full-viewport ocean that descends with the depth spring: sunlight fades,
 * twilight and midnight cross over, bioluminescence appears, and the whole
 * layer drifts upward as the player goes deeper.
 */
export function OceanBackground({ depth }: { depth?: MotionValue<number> }) {
  const fallback = useMotionValue(0);
  const value = depth ?? fallback;

  const surface = useTransform(value, (v) => 1 - ramp(v, 200, 1200));
  const twilight = useTransform(
    value,
    (v) => ramp(v, 600, 1500) * (1 - ramp(v, 2400, 3600)),
  );
  const midnight = useTransform(
    value,
    (v) => ramp(v, 2200, 3400) * (1 - ramp(v, 4600, 6000)),
  );
  const abyss = useTransform(value, (v) => ramp(v, 4600, 6500));
  const rays = useTransform(value, (v) => (1 - ramp(v, 0, 900)) * 0.5);
  const bubbles = useTransform(value, (v) => 1 - ramp(v, 0, 1500));
  const specks = useTransform(value, (v) => ramp(v, 1100, 3200) * 0.9);
  const drift = useTransform(value, (v) => -(v / MAX_DEPTH) * 70);
  const vignette = useTransform(value, (v) => 0.2 + (v / MAX_DEPTH) * 0.5);

  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#020812]"
    >
      <motion.div
        style={{
          opacity: surface,
          background:
            "radial-gradient(130% 90% at 50% -10%, #2a86ad 0%, #0f5679 28%, #083049 58%, #041322 100%)",
        }}
        className="absolute inset-0"
      />
      <motion.div
        style={{
          opacity: twilight,
          background:
            "linear-gradient(180deg, #072b42 0%, #041c2f 45%, #020e1c 100%)",
        }}
        className="absolute inset-0"
      />
      <motion.div
        style={{
          opacity: midnight,
          background:
            "linear-gradient(180deg, #04162a 0%, #020b18 50%, #01060f 100%)",
        }}
        className="absolute inset-0"
      />
      <motion.div
        style={{
          opacity: abyss,
          background:
            "radial-gradient(120% 90% at 50% 8%, #081d33 0%, #02070f 55%, #000308 100%)",
        }}
        className="absolute inset-0"
      />

      <motion.div style={{ opacity: rays, y: drift }} className="absolute inset-0">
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

      <motion.div style={{ opacity: bubbles }} className="absolute inset-0">
        {BUBBLES.map((bubble) => (
          <span
            key={`${bubble.left}-${bubble.size}`}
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

      <motion.div style={{ opacity: specks }} className="absolute inset-0">
        {SPECKS.map((speck) => (
          <span
            key={`${speck.left}-${speck.top}`}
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
            "radial-gradient(120% 90% at 50% 45%, transparent 35%, rgba(0,3,8,0.85) 100%)",
        }}
        className="absolute inset-0"
      />
    </div>
  );
}
