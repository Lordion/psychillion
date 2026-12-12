# 0004 — The run is one arc: flat gate, rising pressure, boundary-only saves

- **Status:** Accepted
- **Date:** 2026-12-12
- **Relates to:** [0001](0001-rarity-is-relative-to-the-prompt.md), [0003](0003-pool-compilation-and-determinism.md)

## Context

Endless mode is a chain of seven-prompt stages. Two knobs decide how long a run lasts: the **gate** (points needed to advance) and the **timer** (how much thinking time each question grants). Tuning them independently produces either a run that never ends or one that ends arbitrarily at stage 2.

The PRD's 250-pt gate is 36% of the 700-pt maximum: roughly two 100-pt answers plus a 60, or four 60s. A player who names famous psychologists all round scores 70–105 and fails immediately. That is intentional (the gate rewards depth of knowledge), but it means the gate alone would be the entire difficulty curve if the timer never moved.

## Decision

1. **A run is one continuous arc.** Stages chain without interruption; depth accumulates; the run ends at the first failed gate. No retries, no mid-run restarts.
2. **The gate is flat at 250 pts (2,500 m) per stage**, stored as a single constant next to the tier table. It is re-calibrated only after the first real seed, by simulating a median player (assume they name the most-viewed answer about half the time) and checking the pass rate of stages 1–3.
3. **The timer ceiling ramps down per question:**

   ```
   ceiling(q) = max(10, 25 − ceil(max(0, q − 7) / 5))
   ```

   where `q` is the 1-based question index **within the run**. Q1–7 = 25.0 s, Q8–12 = 24.0 s, Q13–17 = 23.0 s, … Q82+ = 10.0 s.
4. **The ramp never resets** at a stage boundary. That is what makes a run a single arc rather than a sequence of independent dives, and it means the timer, not the gate, ends long runs.
5. **The daily is exempt.** It is always 25.0 s, seven prompts, no ramp.
6. **The player can see the pressure.** The displayed ceiling is the current value, not a constant 25.0; when it drops, the timer readout flashes once and the bar's maximum visibly shortens. A player who does not notice the shrink has been failed by the UI, not by the game.
7. **Persistence happens at question boundaries only** — after each reveal: run seed, question index, stage, depth, per-question outcomes. A reload restores the next unanswered question. A reload *during* a question records that question as a **miss**; this removes the "refresh to reset the clock" exploit. Mid-question state is never persisted.
8. **Storage keys** are namespaced by pool version, matching the daily scheme in [0003](0003-pool-compilation-and-determinism.md#decision).

### Bubbles

- **Three bubbles per run.** Every miss — a timeout or a skip — bursts one; the third ends the run immediately, whatever the gate says. Wrong guesses never cost a bubble — they already cost time.
- Bubbles **never refill**, not even on a stage pass. They are the run's second failure mode: the gate punishes not knowing enough, the bubbles punish not knowing fast enough.
- `lives` is part of the persisted run, defaulted to 3 when restoring a run written before bubbles existed.
- The daily has no bubbles: seven prompts, one pass, no lives. `livesAfter()` in `src/lib/lives.ts` returns the count unchanged for any mode other than endless, and that rule is unit-tested, so the daily cannot spend a bubble by construction.

## Consequences

- Because the ramp is per-question and continuous, drops land mid-stage (stage 2 is four questions at 24 s, then three at 23 s). This is accepted: the alternative of one-second-per-stage is far harsher, and 10 s arrives at stage 16 instead of roughly stage 11.
- Depth is the only leaderboard-comparable number, and it is bounded in practice by the ramp rather than by the gate.
- The timer must be computed from a question-start timestamp, not from a decrementing counter, so that throttled timers and slow frames cannot buy thinking time.
- A resumed run needs its `questionIndex` to be authoritative: the ceiling is derived from it, never stored, so a corrupted save cannot mint a 25 s question at question 60.
- The gate constant and the ramp constants live in one module with unit tests; changing difficulty is a constants change plus a re-verification of the simulated pass rate.

## Open questions

- Whether to display the *next* ceiling ("Q13 → 23.0 s") as a warning, or let the shrink be a surprise. Leaning toward a single unobtrusive warning.
