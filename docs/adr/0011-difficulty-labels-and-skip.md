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

Every prompt carries `difficulty: "easy" | "medium" | "hard"`, derived **at seed time** from the family (and, for concept prompts, the id), and stored on the prompt:

| Family | Label | Why |
|---|---|---|
| Contribution | easy | "Name a contribution of Sigmund Freud" — the educational default |
| Birth century | easy | generic |
| Concept (all) | easy | broad |
| Filipino concepts | easy | taught in class |
| Field | medium | a school or field of study |
| Concept (school) | medium | a school's concepts |
| Filipino proponents | medium | specific, but local canon |
| Nationality | hard | generic geography; kept for hard mode only |
| Institution | hard | a named university |
| Award | hard | a named award |
| Proponents | hard | specific names |

The label is **informational and structural**: it does not change points or matching, but it is the input to the dive-composition quotas below. It is shown as a coloured badge next to the prompt counter, with a tooltip ("Broad prompt" / "Specific award, institution or proponent"), and repeated in the summary.

Deriving it at seed time (rather than in the client) means the label is stable for a pool version and testable without a browser.

### Dive composition

- **Every dive is two medium prompts plus five easy ones**, daily and endless alike. Medium is the educational band — a school of thought, a field, a concept family; easy is the contribution band — a person and the concepts they built — plus the birth-century and broad-concept prompts.
- **Contribution prompts** ("Name a contribution of Sigmund Freud to psychology") accept any concept that person developed or extended, so the answer is knowledge rather than name recall.
- **No hard prompts in normal play.** Nationality, awards, named universities and single-concept proponent prompts stay in the pool with their labels, but the default quota never draws them. This supersedes the earlier "one hard in the daily / 50 % per endless stage" rule, which was producing exactly the obscure-institution trivia the composition is meant to avoid.
- The quota is one constant, `DIVE_QUOTA = { hard: 0, medium: 2 }` in `src/lib/draw.ts`; raising it is a one-line change if a "hard mode" is ever wanted.
- Prompts do not repeat within a run (`RunState.used`); if the remaining pool cannot fill a dive, the exclusion is dropped rather than failing the run.
- The draw is unit-tested: 2 medium + 5 easy, determinism, exclusion, and explicit quota handling.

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
