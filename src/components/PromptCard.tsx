import { DIFFICULTY_META } from "@/lib/difficulty";
import type { Prompt } from "@/types/game";

export function PromptCard({
  prompt,
  index,
  total,
  remaining,
  ceiling,
  stage,
  endless,
}: {
  prompt: Prompt;
  index: number;
  total: number;
  remaining: number;
  ceiling: number;
  stage?: number;
  endless?: boolean;
}) {
  const ratio = Math.min(1, Math.max(0, remaining / ceiling));
  const urgent = remaining <= 5;
  const seconds = Math.max(0, remaining).toFixed(1);
  const announcement =
    remaining <= 0
      ? "Time"
      : remaining <= 5
        ? "Five seconds"
        : remaining <= 10
          ? "Ten seconds"
          : "";
  const difficulty = DIFFICULTY_META[prompt.difficulty];

  return (
    <section className="rounded-2xl border border-white/10 bg-[#0b1e36]/80 p-5 shadow-[0_20px_60px_-30px_rgba(0,0,0,0.9)] backdrop-blur sm:p-7">
      <header className="flex items-center justify-between text-[10px] uppercase tracking-[0.28em] text-slate-400">
        <span className="flex items-center gap-2">
          {endless ? <span>Stage {stage}</span> : null}
          <span>
            Prompt {index + 1}/{total}
          </span>
          <span
            title={difficulty.hint}
            className="rounded-full border px-1.5 py-0.5 text-[9px] tracking-[0.16em]"
            style={{
              color: difficulty.color,
              borderColor: `${difficulty.color}55`,
              backgroundColor: `${difficulty.color}12`,
            }}
          >
            {difficulty.label}
          </span>
        </span>
        <span
          role="timer"
          className={`tabular text-sm font-semibold ${
            urgent ? "text-rose-300" : "text-cyan-200"
          }`}
          style={{ color: urgent ? undefined : "#22d3ee" }}
        >
          {seconds}s
        </span>
      </header>

      <span className="sr-only" aria-live="polite">
        {announcement}
      </span>

      <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
        <div
          className={`h-full rounded-full ${
            urgent ? "bg-rose-400" : "bg-gradient-to-r from-cyan-300 to-teal-300"
          }`}
          style={{
            width: `${ratio * 100}%`,
            transition: "width 120ms linear",
          }}
        />
      </div>

      <h2 className="mt-6 text-balance text-2xl font-semibold leading-tight text-slate-50 sm:text-3xl">
        {prompt.text}
      </h2>
    </section>
  );
}
