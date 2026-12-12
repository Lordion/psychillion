"use client";

import { SkipForward } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";

export function GuessInput({
  onSubmit,
  onSkip,
  disabled,
  message,
  shake,
}: {
  onSubmit: (guess: string) => void;
  onSkip: () => void;
  disabled: boolean;
  message: string | null;
  shake: number;
}) {
  const [value, setValue] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!disabled) inputRef.current?.focus();
  }, [disabled]);

  return (
    <form
      className="mt-4"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(value);
      }}
    >
      <motion.div
        key={shake}
        animate={shake === 0 ? { x: 0 } : { x: [0, -7, 7, -4, 4, 0] }}
        transition={{ duration: 0.32 }}
        className="flex gap-2"
      >
        <label htmlFor="guess" className="sr-only">
          Psychologist name
        </label>
        <input
          id="guess"
          ref={inputRef}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          disabled={disabled}
          placeholder="Type a psychologist…"
          autoComplete="off"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="send"
          inputMode="text"
          className="min-w-0 flex-1 rounded-xl border border-white/10 bg-[#071527] px-4 py-3 text-base text-slate-100 placeholder:text-slate-400 focus:border-cyan-400/60 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={disabled}
          className="rounded-xl bg-cyan-400 px-5 py-3 text-sm font-semibold text-[#04121f] transition hover:bg-cyan-300 disabled:opacity-40"
        >
          Guess
        </button>
        <button
          type="button"
          onClick={onSkip}
          disabled={disabled}
          title="Skip this prompt"
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 px-3 py-3 text-sm font-semibold text-slate-300 transition hover:bg-white/5 disabled:opacity-40"
        >
          <SkipForward className="h-4 w-4" aria-hidden />
          <span className="hidden sm:inline">Skip</span>
          <span className="sr-only sm:hidden">Skip</span>
        </button>
      </motion.div>

      <p
        aria-live="assertive"
        className={`mt-2 min-h-5 text-sm ${message === null ? "text-transparent" : "text-rose-300"}`}
      >
        {message ?? "\u00A0"}
      </p>
    </form>
  );
}
