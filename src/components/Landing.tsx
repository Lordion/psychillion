"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { POOL_VERSION } from "@/data/pool-version";
import { formatDepth } from "@/lib/share";
import { emptyStats, loadDailyRecord, loadRun, loadStats, todayUTC } from "@/lib/storage";
import { TIER_COLORS, TIER_EMOJI, TIER_LABELS, TIER_POINTS } from "@/lib/tiers";
import type { DiveRecord, RunState, Stats } from "@/types/game";

function untilMidnight(): string {
  const now = new Date();
  const next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  const ms = Math.max(0, next - now.getTime());
  const hours = Math.floor(ms / 3_600_000);
  const minutes = Math.floor((ms % 3_600_000) / 60_000);
  const seconds = Math.floor((ms % 60_000) / 1_000);
  return [hours, minutes, seconds]
    .map((value) => String(value).padStart(2, "0"))
    .join(":");
}

export function Landing() {
  const [stats, setStats] = useState<Stats>(emptyStats());
  const [record, setRecord] = useState<DiveRecord | null>(null);
  const [run, setRun] = useState<RunState | null>(null);
  const [countdown, setCountdown] = useState("--:--:--");

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- localStorage can only be read after mount */
    const today = todayUTC();
    setStats(loadStats());
    setRecord(loadDailyRecord(today, POOL_VERSION));
    setRun(loadRun());
    setCountdown(untilMidnight());
    /* eslint-enable react-hooks/set-state-in-effect */

    const timer = window.setInterval(() => setCountdown(untilMidnight()), 1_000);
    return () => window.clearInterval(timer);
  }, []);

  const maxTier = Math.max(1, ...stats.tierCounts);

  return (
    <main className="mx-auto w-full max-w-2xl px-4 pb-16 pt-10 sm:px-6">
      <header className="text-center">
        <p className="text-[10px] uppercase tracking-[0.4em] text-cyan-300/80">
          Endless psychologist trivia
        </p>
        <h1 className="mt-2 text-5xl font-semibold tracking-tight text-slate-50">
          Psychillion
        </h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-slate-400">
          Seven prompts. Twenty-five seconds each. The rarer the psychologist,
          the deeper you dive.
        </p>
      </header>

      <div className="mt-8 grid gap-3 sm:grid-cols-2">
        <section className="rounded-2xl border border-white/10 bg-[#0b1e36]/80 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-300">
              Daily dive
            </h2>
            <span className="rounded-full bg-cyan-400/10 px-2 py-0.5 text-[10px] uppercase tracking-widest text-cyan-200">
              {stats.dailyStreak > 0 ? `${stats.dailyStreak} day streak` : "today"}
            </span>
          </div>

          {record === null ? (
            <p className="mt-3 text-sm text-slate-400">
              Same seven prompts for everyone, seeded by today&apos;s date.
            </p>
          ) : (
            <p className="mt-3 text-sm text-slate-300">
              Completed today at{" "}
              <span className="tabular text-cyan-200">
                {formatDepth(record.totalPoints * 10)}
              </span>
              .
            </p>
          )}

          <Link
            href="/daily"
            className="mt-4 block rounded-xl bg-cyan-400 px-4 py-2.5 text-center text-sm font-semibold text-[#04121f] transition hover:bg-cyan-300"
          >
            {record === null ? "Begin dive" : "See result"}
          </Link>

          <p className="mt-3 text-center text-[11px] text-slate-500">
            Next dive in <span className="tabular">{countdown}</span>
          </p>
        </section>

        <section className="rounded-2xl border border-white/10 bg-[#0b1e36]/80 p-5">
          <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-300">
            Endless dive
          </h2>
          <p className="mt-3 text-sm text-slate-400">
            {run === null
              ? "Stages of seven. Clear the gate, lose a second, go deeper."
              : `Stage ${run.stage} in progress · ${formatDepth(run.depth)} banked.`}
          </p>
          <dl className="mt-3 flex gap-4 text-xs text-slate-500">
            <div>
              <dt className="uppercase tracking-widest">Best stage</dt>
              <dd className="tabular text-base text-slate-200">{stats.bestStage}</dd>
            </div>
            <div>
              <dt className="uppercase tracking-widest">Best depth</dt>
              <dd className="tabular text-base text-slate-200">
                {formatDepth(stats.bestDepth)}
              </dd>
            </div>
          </dl>
          <Link
            href="/endless"
            className="mt-4 block rounded-xl border border-cyan-400/30 bg-cyan-400/10 px-4 py-2.5 text-center text-sm font-semibold text-cyan-200 transition hover:bg-cyan-400/20"
          >
            {run === null ? "Start run" : "Continue run"}
          </Link>
        </section>
      </div>

      <section className="mt-3 grid grid-cols-3 gap-3">
        {[
          { label: "Dives", value: String(stats.dives) },
          { label: "Best depth", value: formatDepth(stats.bestDepth) },
          { label: "Perfect", value: String(stats.perfectDives) },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-xl border border-white/5 bg-white/[0.02] px-3 py-3 text-center"
          >
            <p className="text-[10px] uppercase tracking-widest text-slate-500">
              {item.label}
            </p>
            <p className="tabular mt-1 text-lg text-slate-100">{item.value}</p>
          </div>
        ))}
      </section>

      <section className="mt-3 rounded-2xl border border-white/10 bg-[#0b1e36]/60 p-5">
        <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
          Your tier profile
        </h2>
        <div className="mt-4 flex h-24 items-end gap-2">
          {TIER_LABELS.map((label, tier) => {
            const count = stats.tierCounts[tier] ?? 0;
            return (
              <div key={label} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                <div
                  className="w-full rounded-t-sm transition-[height] duration-500"
                  style={{
                    height: `${Math.max(4, (count / maxTier) * 100)}%`,
                    backgroundColor: `${TIER_COLORS[tier]}99`,
                  }}
                  title={`${label}: ${count}`}
                />
                <span className="text-[9px] text-slate-600">{count}</span>
              </div>
            );
          })}
        </div>
        <div className="mt-2 flex justify-between text-[9px] uppercase tracking-wider text-slate-500">
          {TIER_LABELS.map((label, tier) => (
            <span key={label} className="flex-1 text-center">
              {TIER_EMOJI[tier]}
            </span>
          ))}
        </div>
      </section>

      <details className="mt-3 rounded-2xl border border-white/10 bg-[#0b1e36]/60 p-5">
        <summary className="cursor-pointer text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
          How to play
        </summary>
        <div className="mt-4 space-y-3 text-sm text-slate-300">
          <p>
            Rarer answers score more. Within each prompt, the seven-point scale is
            computed from twelve months of English Wikipedia pageviews:
          </p>
          <ul className="grid grid-cols-2 gap-1.5 text-xs">
            {TIER_LABELS.map((label, tier) => (
              <li key={label} className="flex items-center gap-2">
                <span aria-hidden>{TIER_EMOJI[tier]}</span>
                <span style={{ color: TIER_COLORS[tier] }}>{label}</span>
                <span className="tabular ml-auto text-slate-500">
                  {TIER_POINTS[tier]} pts
                </span>
              </li>
            ))}
          </ul>
          <p>
            One point is ten metres. A perfect dive is 7,000 m. In endless, seven
            prompts make a stage; score 250 to descend, and the clock loses a
            second every five questions from the second stage on, down to ten.
          </p>
          <p className="text-xs text-slate-500">
            Prompts are generated from Wikidata; rarity comes from Wikimedia
            pageviews. No answer is written by hand.
          </p>
        </div>
      </details>

      <footer className="mt-10 text-center text-[11px] leading-relaxed text-slate-600">
        Data from Wikidata and Wikimedia pageviews (CC0). Not affiliated with
        Wikimedia.
      </footer>
    </main>
  );
}
