"use client";

import { Check, Copy, House, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { TierIcon } from "@/components/TierIcon";
import { DIFFICULTY_META } from "@/lib/difficulty";
import { isMiss } from "@/lib/lives";
import { buildShareText, copyShareText, formatDepth } from "@/lib/share";
import { MISS_EMOJI, TIER_COLORS, TIER_EMOJI, TIER_LABELS } from "@/lib/tiers";
import type { Pool, QuestionResult } from "@/types/game";

function dayNumber(date: string): number {
  const epoch = Date.UTC(2026, 0, 1);
  const target = new Date(`${date}T00:00:00Z`).getTime();
  return Math.max(1, Math.floor((target - epoch) / 86_400_000) + 1);
}

export function SummaryScreen({
  mode,
  results,
  pool,
  depth,
  stage,
  stagePassed,
  endReason,
  practice,
  onPractice,
  onRestart,
  date,
}: {
  mode: "daily" | "endless";
  results: QuestionResult[];
  pool: Pool | null;
  depth: number;
  stage: number;
  stagePassed: boolean | null;
  endReason: "gate" | "bubbles" | null;
  practice: boolean;
  onPractice: () => void;
  onRestart: () => void;
  date: string;
}) {
  const [copied, setCopied] = useState<"idle" | "ok" | "fail">("idle");
  const prompts = new Map((pool?.prompts ?? []).map((prompt) => [prompt.id, prompt]));
  const answers = new Map((pool?.answers ?? []).map((answer) => [answer.id, answer]));

  const total = results.reduce((sum, result) => sum + result.points, 0);
  const glyphs = results.map((result) =>
    result.tier === null ? MISS_EMOJI : TIER_EMOJI[result.tier],
  );

  const label = mode === "daily" ? `#${dayNumber(date)}` : `Stage ${stage}`;
  const shareText = buildShareText({
    mode,
    label,
    depth,
    glyphs,
    ...(typeof window === "undefined" ? {} : { url: window.location.origin }),
  });

  const title =
    mode === "daily"
      ? "Daily dive"
      : endReason === "bubbles"
        ? "All bubbles burst"
        : endReason === "gate"
          ? "Gate missed"
          : stagePassed === false
            ? "Run over"
            : "Dive complete";

  return (
    <div className="space-y-5">
      <header className="rounded-2xl border border-white/10 bg-[#0b1e36]/75 p-6 backdrop-blur">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[10px] uppercase tracking-[0.28em] text-slate-400">
            {title}
          </p>
          {practice ? (
            <span className="rounded-full border border-white/15 px-2 py-0.5 text-[10px] uppercase tracking-widest text-slate-400">
              Practice
            </span>
          ) : null}
        </div>
        <h1 className="mt-1 text-3xl font-semibold text-slate-50">
          {formatDepth(depth)}
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          {total} pts
          {mode === "daily"
            ? `, ${results.filter((result) => !isMiss(result)).length}/7 answered`
            : `, reached stage ${stage}`}
        </p>

        <div className="mt-4 text-2xl tracking-[0.2em]" aria-label="Share preview">
          {glyphs.join("")}
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              void copyShareText(shareText).then((ok) =>
                setCopied(ok ? "ok" : "fail"),
              );
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-4 py-2 text-sm font-semibold text-[#04121f] transition hover:bg-cyan-300"
          >
            {copied === "ok" ? (
              <Check className="h-4 w-4" aria-hidden />
            ) : (
              <Copy className="h-4 w-4" aria-hidden />
            )}
            {copied === "ok" ? "Copied" : copied === "fail" ? "Copy failed" : "Copy result"}
          </button>
          {mode === "daily" && !practice ? (
            <button
              type="button"
              onClick={onPractice}
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-4 py-2 text-sm font-semibold text-slate-200 transition hover:bg-white/5"
            >
              <RotateCcw className="h-4 w-4" aria-hidden />
              Practice this dive
            </button>
          ) : (
            <button
              type="button"
              onClick={onRestart}
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-4 py-2 text-sm font-semibold text-slate-200 transition hover:bg-white/5"
            >
              <RotateCcw className="h-4 w-4" aria-hidden />
              {mode === "daily" ? "Back to start" : "New run"}
            </button>
          )}
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-4 py-2 text-sm font-semibold text-slate-200 transition hover:bg-white/5"
          >
            <House className="h-4 w-4" aria-hidden />
            Home
          </Link>
        </div>
      </header>

      <ul className="space-y-3">
        {results.map((result, index) => {
          const prompt = prompts.get(result.promptId);
          const answer =
            result.answerId === null ? null : (answers.get(result.answerId) ?? null);
          const rarestId =
            prompt === undefined ? undefined : prompt.answerIds[prompt.answerIds.length - 1];
          const rarest = rarestId === undefined ? null : (answers.get(rarestId) ?? null);
          const difficulty = prompt === undefined ? null : DIFFICULTY_META[prompt.difficulty];

          return (
            <li
              key={`${result.promptId}-${index}`}
              className="rounded-2xl border border-white/10 bg-[#0b1e36]/55 p-4 backdrop-blur"
            >
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm font-medium text-slate-200">
                  {prompt?.text ?? result.promptId}
                  {difficulty === null ? null : (
                    <span
                      className="ml-2 rounded-full border px-1.5 py-0.5 align-middle text-[9px] uppercase tracking-widest"
                      style={{
                        color: difficulty.color,
                        borderColor: `${difficulty.color}55`,
                      }}
                    >
                      {difficulty.label}
                    </span>
                  )}
                </p>
                <span className="tabular shrink-0 text-sm text-slate-400">
                  {result.points} pts
                </span>
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                <span className={answer === null ? "text-slate-400" : "text-cyan-200"}>
                  {answer === null
                    ? result.skipped === true
                      ? "Skipped"
                      : "Missed"
                    : answer.name}
                </span>
                {result.tier === null ? null : (
                  <span
                    className="inline-flex items-center gap-1"
                    style={{ color: TIER_COLORS[result.tier] }}
                  >
                    <TierIcon tier={result.tier} size={12} />
                    {TIER_LABELS[result.tier]}
                  </span>
                )}
              </div>

              {answer !== null && answer.note.length > 0 ? (
                <p className="mt-1 text-xs leading-relaxed text-slate-400">
                  {answer.note}
                </p>
              ) : null}

              {rarest === null ? null : (
                <p className="mt-2 text-xs text-slate-400">
                  Rarest answer:{" "}
                  <span className="text-slate-300">{rarest.name}</span>
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
