"use client";

import { motion, useReducedMotion } from "motion/react";

import { TierBadge } from "@/components/TierBadge";
import { formatDepth } from "@/lib/share";
import { TIER_COLORS, TIER_LABELS, TIER_POINTS } from "@/lib/tiers";
import type { RevealInfo } from "@/hooks/usePsychillionGame";
import type { TierIndex } from "@/types/game";

const SHORT_LABELS = ["Plankton", "Clever", "Schooler", "Rare", "Deep", "Krillion"];

function TierTrack({ tier }: { tier: TierIndex }) {
  const reduced = useReducedMotion();

  return (
    <div className="mt-4" aria-hidden>
      <div className="flex items-end gap-1.5">
        {TIER_LABELS.map((label, index) => {
          const active = index === tier;
          const color = TIER_COLORS[index] ?? "#22d3ee";
          return (
            <div
              key={label}
              className="relative flex flex-1 flex-col items-center gap-1.5"
            >
              {active && !reduced ? (
                <motion.span
                  className="absolute -top-2.5 h-1.5 w-1.5 rotate-45"
                  style={{ backgroundColor: color }}
                  initial={{ y: -7, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{
                    type: "spring",
                    stiffness: 320,
                    damping: 18,
                    delay: 0.2,
                  }}
                />
              ) : null}
              <motion.div
                className="w-full rounded-full"
                style={{
                  backgroundColor: color,
                  boxShadow: active ? `0 0 16px ${color}` : undefined,
                }}
                initial={reduced ? false : { height: 3, opacity: 0.18 }}
                animate={{
                  height: active ? 9 : 3,
                  opacity: active ? 1 : 0.18,
                }}
                transition={{
                  type: "spring",
                  stiffness: 300,
                  damping: 20,
                  delay: index * 0.05,
                }}
              />
              <motion.span
                className="text-[8px] font-semibold uppercase tracking-[0.12em]"
                style={{ color: active ? color : "#64748b" }}
                initial={reduced ? false : { opacity: 0, y: 3 }}
                animate={{ opacity: active ? 1 : 0.45, y: 0 }}
                transition={{ delay: 0.15 + index * 0.05 }}
              >
                {SHORT_LABELS[index]}
              </motion.span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function views(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${Math.round(value / 1_000)}k`;
  return String(value);
}

const SAMPLE_POINTS = [TIER_POINTS[0], TIER_POINTS[2], TIER_POINTS[5]];

export function TierReveal({
  reveal,
  onNext,
}: {
  reveal: RevealInfo;
  onNext: () => void;
}) {
  const { answer, rank, tier, result, samples } = reveal;
  const hit = answer !== null && tier !== null;

  return (
    <motion.section
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24 }}
      aria-live="polite"
      className="mt-4 rounded-2xl border border-white/10 bg-[#0b1e36]/85 p-5 backdrop-blur"
    >
      {hit ? (
        <>
          <p className="text-[10px] uppercase tracking-[0.28em] text-slate-400">
            You named
          </p>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h3 className="text-xl font-semibold text-slate-50">{answer.name}</h3>
            <span className="tabular text-sm text-cyan-200">
              +{result.points} pts
            </span>
            <span className="tabular text-sm text-fuchsia-200">
              {formatDepth(result.points * 10)} deeper
            </span>
          </div>

          {answer.note.length > 0 ? (
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              {answer.note}
            </p>
          ) : null}

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 320, damping: 16 }}
            >
              <TierBadge tier={tier} points={result.points} />
            </motion.div>
            <span className="tabular text-xs text-slate-400">
              #{rank} of this prompt&apos;s pool
            </span>
            {answer.views12m > 0 ? (
              <span className="tabular text-xs text-slate-400">
                {views(answer.views12m)} views in 12 mo
              </span>
            ) : null}
          </div>

          <TierTrack tier={tier} />
        </>
      ) : (
        <>
          <p className="text-[10px] uppercase tracking-[0.28em] text-slate-400">
            {result.skipped === true ? "Skipped: 0 points" : "Time's up: 0 points"}
          </p>
          <h3 className="mt-1 text-lg font-semibold text-slate-50">
            Three answers that counted
          </h3>
          <ul className="mt-3 space-y-2">
            {samples.map((sample, index) => (
              <li
                key={sample.id}
                className="flex items-baseline justify-between gap-3 rounded-lg border border-white/5 bg-white/[0.03] px-3 py-2"
              >
                <span className="text-sm text-slate-200">{sample.name}</span>
                <span className="tabular text-xs text-slate-400">
                  {SAMPLE_POINTS[index] ?? 0} pts, {views(sample.views12m)} views
                </span>
              </li>
            ))}
          </ul>
        </>
      )}

      <button
        type="button"
        onClick={onNext}
        className="mt-4 w-full rounded-xl border border-cyan-400/30 bg-cyan-400/10 px-4 py-2.5 text-sm font-semibold text-cyan-200 transition hover:bg-cyan-400/20"
      >
        Continue
      </button>
    </motion.section>
  );
}
