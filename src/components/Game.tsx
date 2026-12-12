"use client";

import { ArrowLeft, Droplet, Play } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { motion, useSpring } from "motion/react";

import { DepthGauge, DepthRail } from "@/components/DepthGauge";
import { GuessInput } from "@/components/GuessInput";
import { OceanBackground } from "@/components/OceanBackground";
import { PromptCard } from "@/components/PromptCard";
import { SummaryScreen } from "@/components/SummaryScreen";
import { TierReveal } from "@/components/TierReveal";
import { usePsychillionGame } from "@/hooks/usePsychillionGame";
import { formatDepth } from "@/lib/share";
import { GATE, LIVES, MAX_DEPTH, QUESTIONS_PER_DIVE, TIMER_FLOOR, TIMER_START } from "@/lib/timer";

export function Game({ mode }: { mode: "daily" | "endless" }) {
  const game = usePsychillionGame(mode);
  const stagePoints = game.results.reduce((sum, result) => sum + result.points, 0);

  const depthSpring = useSpring(0, { stiffness: 60, damping: 18, mass: 0.8 });
  useEffect(() => {
    depthSpring.set(game.depth);
  }, [game.depth, depthSpring]);

  return (
    <>
      <OceanBackground depth={depthSpring} />
      <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col px-4 pb-12 pt-6 sm:px-6">
        <nav className="mb-5 flex items-center justify-between text-xs text-slate-400">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 transition hover:text-cyan-200"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
            Psychillion
          </Link>

          <div className="flex items-center gap-3">
            <span className="uppercase tracking-[0.28em]">
              {mode === "daily" ? "Daily dive" : `Stage ${game.stage}`}
            </span>
            {mode === "endless" ? (
              <span
                className="flex items-center gap-1"
                aria-label={`${game.lives} of ${LIVES} bubbles left`}
              >
                {Array.from({ length: LIVES }, (_, index) => (
                  <motion.span
                    key={index}
                    animate={{
                      scale: index < game.lives ? 1 : 0.5,
                      opacity: index < game.lives ? 1 : 0.18,
                    }}
                    transition={{ type: "spring", stiffness: 320, damping: 18 }}
                  >
                    <Droplet
                      size={13}
                      className={
                        index < game.lives ? "text-cyan-300" : "text-slate-500"
                      }
                      fill={index < game.lives ? "currentColor" : "none"}
                      aria-hidden
                    />
                  </motion.span>
                ))}
              </span>
            ) : null}
          </div>
        </nav>

        {game.status === "loading" ? (
          <div className="space-y-4" aria-busy="true">
            <div className="h-10 animate-pulse rounded-xl bg-white/5" />
            <div className="h-44 animate-pulse rounded-2xl bg-white/5" />
            <div className="h-12 animate-pulse rounded-xl bg-white/5" />
            <p className="text-center text-xs text-slate-500">
              Loading the dive data…
            </p>
          </div>
        ) : null}

        {game.status === "error" ? (
          <div className="rounded-2xl border border-rose-400/20 bg-rose-400/5 p-6">
            <h1 className="text-lg font-semibold text-rose-200">
              Couldn&apos;t start the dive
            </h1>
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
          <section className="rounded-2xl border border-white/10 bg-[#0b1e36]/75 p-6 backdrop-blur">
            <h1 className="text-3xl font-semibold text-slate-50">
              {mode === "daily" ? "Today’s dive" : "Endless dive"}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              {mode === "daily"
                ? "Seven prompts, twenty-five seconds each. The rarer the psychologist, the deeper you go."
                : "Seven prompts per stage. Score 250 points to dive deeper, and the clock loses a second every five questions."}
            </p>
            <dl className="mt-5 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-white/[0.03] px-2 py-3">
                <dt className="text-[10px] uppercase tracking-widest text-slate-500">
                  Prompts
                </dt>
                <dd className="tabular mt-1 text-lg text-slate-100">
                  {QUESTIONS_PER_DIVE}
                </dd>
              </div>
              <div className="rounded-xl bg-white/[0.03] px-2 py-3">
                <dt className="text-[10px] uppercase tracking-widest text-slate-500">
                  Timer
                </dt>
                <dd className="tabular mt-1 text-lg text-slate-100">
                  {mode === "daily"
                    ? `${TIMER_START}s`
                    : `${TIMER_START}s to ${TIMER_FLOOR}s`}
                </dd>
              </div>
              <div className="rounded-xl bg-white/[0.03] px-2 py-3">
                <dt className="text-[10px] uppercase tracking-widest text-slate-500">
                  Gate
                </dt>
                <dd className="tabular mt-1 flex items-center justify-center gap-1 text-lg text-slate-100">
                  {mode === "daily" ? "None" : `${GATE} pts`}
                </dd>
              </div>
            </dl>
            {mode === "endless" ? (
              <p className="mt-4 flex items-center gap-1.5 text-xs text-slate-400">
                <Droplet size={13} className="text-cyan-300" aria-hidden />
                Three bubbles. Every miss bursts one. All three gone ends the run.
              </p>
            ) : null}
            <button
              type="button"
              onClick={game.start}
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-400 px-4 py-3 text-sm font-semibold text-[#04121f] transition hover:bg-cyan-300"
            >
              <Play className="h-4 w-4" aria-hidden />
              {mode === "daily" ? "Begin dive" : "Start run"}
            </button>
          </section>
        ) : null}

        {game.status === "playing" && game.prompt !== null ? (
          <>
            <DepthRail depth={depthSpring} maxDepth={MAX_DEPTH} />
            <DepthGauge depth={depthSpring} maxDepth={MAX_DEPTH} />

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
            endReason={game.endReason}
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
    </>
  );
}
