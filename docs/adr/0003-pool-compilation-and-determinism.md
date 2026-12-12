# 0003 — Compiled pool as a versioned static asset; no backend in the MVP

- **Status:** Accepted
- **Date:** 2026-12-12
- **Relates to:** [0001](0001-rarity-is-relative-to-the-prompt.md), [0002](0002-layered-answer-matching.md)

## Context

The game must be fully deterministic with no runtime LLM or AI calls, and the MVP has no accounts, no leaderboard and no cross-device state. The only genuinely dynamic thing is "which seven prompts is today's dive", which is a pure function of the date.

The PRD's original shape — `src/data/psychologists-pool.json` imported by the app — means Next bundles the dataset into a JavaScript chunk. At full size (thousands of psychologists, hundreds of prompts, aliases) that is a multi-megabyte module parsed on the main thread before the input becomes interactive, on mobile, on every visit.

Supabase is listed in the stack but has nothing to serve in the MVP.

## Decision

1. **The seed script compiles the pool** into `public/data/psychologists-pool.v{N}.json` and writes it as a static asset, served immutable and long-cached. `N` is `poolVersion`, a monotonically increasing integer bumped by every successful seed.
2. **Index-based payload.** Canonical names, normalized names and aliases live once in an `answers[]` table. Each prompt stores `answerIds: number[]`, `pointsById`, and precomputed tier boundaries. No repeated strings per prompt.
3. **The payload is self-describing:** `poolVersion`, `generatedAt`, source counts (entities ingested, entities dropped for missing pageviews, prompts discarded for `< 12` answers), and the constants used (`POINTS`, gate, timer) so a stale client is detectable.
4. **Loading is lazy and cached.** `src/lib/pool.ts` owns fetch + shape validation. A `PoolSource` interface (`load(): Promise<Pool>`) is the seam; the static implementation is `StaticPoolSource`. Supabase, if it ever lands, is another implementation of the same interface. Game code never imports JSON.
5. **Types live in `src/types/game.ts`** and are the single source of truth for both the script and the app. The seed script imports them; it does not define parallel shapes.
6. **Deterministic seeding.** `seed = fnv1a32("YYYY-MM-DD:" + poolVersion)`, expanded with `mulberry32`. Both are ten-line pure functions with unit tests. Same date + same pool version = same seven prompts, for everyone, everywhere.
7. **Daily results are versioned in storage:** `psychillion:daily:<YYYY-MM-DD>:<poolVersion>`. A pool bump does not corrupt or overwrite an existing day's result; it renders the old day as an archived dive.
8. **No Supabase in the MVP.** Not in `package.json`, not in the deploy. `localStorage` holds stats, streaks and the endless run. The seam in (4) is the whole migration story.

## Consequences

- Regenerating the pool does not retroactively change a finished daily, but it *does* change what today's daily would have been. Only one pool version is live at a time; the daily rollover and the seed must be coordinated (re-seed before the UTC day boundary, never during play).
- First interaction needs the pool fetch. The app renders the shell and a loading state, then enables input. Pool size is therefore a product constraint, not just a data one.
- The seed script is the only thing that may write into `public/data/`; the app treats it as read-only input.
- Deleting or renaming the asset is a deploy-breaking change guarded by the `poolVersion` in the filename.
- Stats stay per-browser and are trivially editable by the player. Accepted for the MVP; there is nothing to cheat for.

## Open questions

None. Occupation breadth, prompt budget and the pageview window are settled in [0007](0007-ingestion-cohort-and-pipeline.md); prompt phrasing is settled in [0006](0006-prompt-generation-and-reveal.md).
