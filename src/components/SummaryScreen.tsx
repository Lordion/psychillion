"use client";

import Link from "next/link";
import { useState } from "react";

import { buildShareText, copyShareText, formatDepth } from "@/lib/share";
import { MISS_EMOJI, TIER_EMOJI, TIER_LABELS } from "@/lib/tiers";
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

  return (
    <div className="space-y-5">
      <header className="rounded-2xl border border-white/10 bg-[#0b1e36]/80 p-6">
        <p className="text-[10px] uppercase tracking-[0.28em] text-slate-400">
          {mode === "daily" ? "Daily dive" : stagePassed === false ? "Run over" : "Dive complete"}
          {practice ? " · practice" : ""}
        </p>
        <h1 className="mt-1 text-3xl font-semibold text-slate-50">
          {formatDepth(depth)}
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          {total} pts ·{" "}
          {mode === "daily"
            ? `${results.filter((r) => !r.timedOut).length}/7 answered`
            : `reached stage ${stage}`}
        </p>

        <div
          className="mt-4 text-2xl tracking-[0.2em]"
          aria-label="Tier grid"
        >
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
            className="rounded-xl bg-cyan-400 px-4 py-2 text-sm font-semibold text-[#04121f] transition hover:bg-cyan-300"
          >
            {copied === "ok" ? "Copied!" : copied === "fail" ? "Copy failed" : "Copy result"}
          </button>
          {mode === "daily" && !practice ? (
            <button
              type="button"
              onClick={onPractice}
              className="rounded-xl border border-white/15 px-4 py-2 text-sm font-semibold text-slate-200 transition hover:bg-white/5"
            >
              Practice this dive
            </button>
          ) : (
            <button
              type="button"
              onClick={onRestart}
              className="rounded-xl border border-white/15 px-4 py-2 text-sm font-semibold text-slate-200 transition hover:bg-white/5"
            >
              {mode === "daily" ? "Back to start" : "New run"}
            </button>
          )}
          <Link
            href="/"
            className="rounded-xl border border-white/15 px-4 py-2 text-sm font-semibold text-slate-200 transition hover:bg-white/5"
          >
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

          return (
            <li
              key={`${result.promptId}-${index}`}
              className="rounded-2xl border border-white/10 bg-[#0b1e36]/60 p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm font-medium text-slate-200">
                  {prompt?.text ?? result.promptId}
                </p>
                <span className="tabular shrink-0 text-sm text-slate-400">
                  {result.points} pts
                </span>
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                <span className={answer === null ? "text-slate-500" : "text-cyan-200"}>
                  {answer === null ? "Missed" : answer.name}
                </span>
                {result.tier === null ? null : (
                  <span className="text-slate-500">
                    {TIER_EMOJI[result.tier]} {TIER_LABELS[result.tier]}
                  </span>
                )}
              </div>

              {rarest === null ? null : (
                <p className="mt-2 text-xs text-slate-500">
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
