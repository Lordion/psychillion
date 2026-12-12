"use client";

import { motion } from "motion/react";

import { TierBadge } from "@/components/TierBadge";
import { formatDepth } from "@/lib/share";
import { TIER_POINTS } from "@/lib/tiers";
import type { RevealInfo } from "@/hooks/usePsychillionGame";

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
            <TierBadge tier={tier} points={result.points} />
            <span className="tabular text-xs text-slate-400">
              #{rank} of this prompt&apos;s pool
            </span>
            {answer.views12m > 0 ? (
              <span className="tabular text-xs text-slate-500">
                {views(answer.views12m)} views in 12 mo
              </span>
            ) : null}
          </div>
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
