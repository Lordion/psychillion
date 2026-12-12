# 0011 — Difficulty labels and the skip action

- **Status:** Accepted
- **Date:** 2026-12-12
- **Relates to:** [0004](0004-run-model-timer-and-persistence.md), [0006](0006-prompt-generation-and-reveal.md), [0010](0010-concepts-proponents-and-filipino-layer.md)

## Context

Two classroom problems the game had:

1. A player cannot tell "Name an American psychologist" (216 answers, generic) from "Name a psychologist who studied at Harvard University" (38 answers, specific) until the clock is already running. Students wanted a difficulty signal before committing.
2. A prompt can be impossible for a given student without being unfair. Without a way out, the only options are guessing randomly or waiting out the clock — both waste a bubble and teach nothing.

## Decision

### Difficulty labels

Every prompt carries `difficulty: "easy" | "medium" | "hard"`, derived **at seed time** from the family and the answer-pool size, and stored on the prompt:

| Signal | Label |
|---|---|
| Award prompt | hard |
| Birth-century prompt | easy |
| Nationality, ≥ 80 answers | easy |
| Nationality, 25–79 | medium |
| Nationality, < 25 | hard |
| Institution, ≥ 50 | medium |
| Institution, < 50 | hard |
| Field, ≥ 40 | easy |
| Field, 15–39 | medium |
| Concept (all) | easy |
| Concept (school) | medium |
| Proponents | hard |
| Filipino concepts | easy |
| Filipino proponents | medium |

The label is **informational**: it does not change points, pools or matching. It is shown as a coloured badge next to the prompt counter, with a tooltip ("Broad prompt" / "Specific award, institution or proponent"), and repeated in the summary.

Deriving it at seed time (rather than in the client) means the label is stable for a pool version and testable without a browser.

### Dive composition

- **Daily: exactly one hard prompt per dive**, guaranteed by construction whenever the pool contains one.
- **Endless: a seeded coin flip per stage.** `hardCountForStage(runSeed, stage)` yields 1 with probability 0.5 and 0 otherwise, so half the stages are hard-free. The design ceiling is two hard prompts per stage; the current policy never asks for more than one.
- Everything else is drawn from the easy/medium pool. Prompts do not repeat within a run (`RunState.used`); if the remaining pool cannot fill a dive, the exclusion is dropped rather than failing the run.
- The draw lives in `src/lib/draw.ts` and is unit-tested: exact quota, determinism, exclusion, and the cap.

### Skip

- A **Skip** button sits beside Guess while a prompt is live.
- Skipping resolves the question immediately with **0 points**, reveals the three sample answers, and behaves exactly like a miss: it bursts a bubble in endless, breaks the prompt streak, and counts against the gate.
- It is not a free hint. A free skip would let a player dodge bubbles whenever a prompt looked hard and still clear a stage, which makes the bubble rule meaningless.
- The daily has no bubbles, so a skip there is simply a 0-point prompt with the answers shown.
- `QuestionResult.skipped` is optional so results stored before this change still load.

## Consequences

- The difficulty badge is only as good as the thresholds. They are one table in `src/lib/difficulty.ts`; re-tuning is a constant change plus a re-seed.
- Because difficulty is stored in the pool, an old pool version keeps its old labels. That is correct: a published daily should not change under a player.
- Skip makes the timeout reveal reachable on demand, which is pedagogically useful: a student who knows they do not know can see the answer immediately instead of waiting 20 seconds.
- A skipped prompt still breaks the endless streak, so "skip to preserve a streak" is not a strategy.

## Open questions

- Whether to show the pool size ("41 answers") alongside the difficulty, which would make the signal honest but might encourage meta-gaming.
