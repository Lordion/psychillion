"use client";

import Link from "next/link";

import { DepthGauge, DepthRail } from "@/components/DepthGauge";
import { GuessInput } from "@/components/GuessInput";
import { PromptCard } from "@/components/PromptCard";
import { SummaryScreen } from "@/components/SummaryScreen";
import { TierReveal } from "@/components/TierReveal";
import { usePsychillionGame } from "@/hooks/usePsychillionGame";
import { formatDepth } from "@/lib/share";
import { GATE, MAX_DEPTH, QUESTIONS_PER_DIVE, TIMER_START, ceilingFor } from "@/lib/timer";

export function Game({ mode }: { mode: "daily" | "endless" }) {
  const game = usePsychillionGame(mode);
  const stagePoints = game.results.reduce((sum, result) => sum + result.points, 0);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col px-4 pb-12 pt-6 sm:px-6">
      <nav className="mb-5 flex items-center justify-between text-xs text-slate-400">
        <Link href="/" className="transition hover:text-cyan-200">
          ← Psychillion
        </Link>
        <span className="uppercase tracking-[0.28em]">
          {mode === "daily" ? "Daily dive" : `Endless · stage ${game.stage}`}
        </span>
      </nav>

      {game.status === "loading" ? (
        <div className="space-y-4" aria-busy="true">
          <div className="h-10 animate-pulse rounded-xl bg-white/5" />
          <div className="h-44 animate-pulse rounded-2xl bg-white/5" />
          <div className="h-12 animate-pulse rounded-xl bg-white/5" />
          <p className="text-center text-xs text-slate-500">Loading the dive data…</p>
        </div>
      ) : null}

      {game.status === "error" ? (
        <div className="rounded-2xl border border-rose-400/20 bg-rose-400/5 p-6">
          <h1 className="text-lg font-semibold text-rose-200">Couldn&apos;t start the dive</h1>
          <p className="mt-2 text-sm text-slate-300">{game.error}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 rounded-xl bg-cyan-400 px-4 py-2 text-sm font-semibold text-[#04121f]"
          >
            Try again
          </button>
        </div>
      ) : null}

      {game.status === "ready" ? (
        <section className="rounded-2xl border border-white/10 bg-[#0b1e36]/80 p-6">
          <h1 className="text-3xl font-semibold text-slate-50">
            {mode === "daily" ? "Today’s dive" : "Endless dive"}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-300">
            {mode === "daily"
              ? "Seven prompts, twenty-five seconds each. The rarer the psychologist, the deeper you go."
              : "Seven prompts per stage. Score 250 points to dive deeper — and the clock loses a second every five questions."}
          </p>
          <dl className="mt-5 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-white/[0.03] px-2 py-3">
              <dt className="text-[10px] uppercase tracking-widest text-slate-500">Prompts</dt>
              <dd className="tabular mt-1 text-lg text-slate-100">{QUESTIONS_PER_DIVE}</dd>
            </div>
            <div className="rounded-xl bg-white/[0.03] px-2 py-3">
              <dt className="text-[10px] uppercase tracking-widest text-slate-500">Timer</dt>
              <dd className="tabular mt-1 text-lg text-slate-100">
                {mode === "daily" ? `${TIMER_START}s` : `${TIMER_START}s→${ceilingFor(82)}s`}
              </dd>
            </div>
            <div className="rounded-xl bg-white/[0.03] px-2 py-3">
              <dt className="text-[10px] uppercase tracking-widest text-slate-500">Gate</dt>
              <dd className="tabular mt-1 text-lg text-slate-100">
                {mode === "daily" ? "—" : `${GATE} pts`}
              </dd>
            </div>
          </dl>
          <button
            type="button"
            onClick={game.start}
            className="mt-6 w-full rounded-xl bg-cyan-400 px-4 py-3 text-sm font-semibold text-[#04121f] transition hover:bg-cyan-300"
          >
            {mode === "daily" ? "Begin dive" : "Start run"}
          </button>
        </section>
      ) : null}

      {game.status === "playing" && game.prompt !== null ? (
        <>
          <DepthRail depth={game.depth} maxDepth={MAX_DEPTH} />
          <DepthGauge depth={game.depth} maxDepth={MAX_DEPTH} />

          {mode === "endless" ? (
            <div className="mt-3">
              <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.2em] text-slate-400">
                <span>Stage points</span>
                <span className="tabular">
                  {stagePoints} / {GATE}
                </span>
              </div>
              <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-white/[0.06]">
                <div
                  className="h-full rounded-full bg-emerald-300/80 transition-[width] duration-500"
                  style={{ width: `${Math.min(100, (stagePoints / GATE) * 100)}%` }}
                />
              </div>
            </div>
          ) : null}

          <div className="mt-4">
            <PromptCard
              prompt={game.prompt}
              index={game.index}
              total={QUESTIONS_PER_DIVE}
              remaining={game.remaining}
              ceiling={game.ceiling}
              stage={game.stage}
              endless={mode === "endless"}
            />
          </div>

          {game.reveal === null ? (
            <GuessInput
              onSubmit={game.submit}
              disabled={false}
              message={game.message}
              shake={game.shake}
            />
          ) : (
            <TierReveal reveal={game.reveal} onNext={game.next} />
          )}
        </>
      ) : null}

      {game.status === "summary" ? (
        <SummaryScreen
          mode={mode}
          results={game.results}
          pool={game.pool}
          depth={game.depth}
          stage={game.stage}
          stagePassed={game.stagePassed}
          practice={game.practice}
          onPractice={game.startPractice}
          onRestart={game.restart}
          date={game.record?.date ?? new Date().toISOString().slice(0, 10)}
        />
      ) : null}

      {game.status === "playing" ? (
        <p className="mt-6 text-center text-[11px] text-slate-600">
          Depth {formatDepth(game.depth)} of {formatDepth(MAX_DEPTH)}
        </p>
      ) : null}
    </main>
  );
}
