# 0009 — Delivery shape: three routes, one engine, committed artifacts

- **Status:** Accepted
- **Date:** 2026-12-12
- **Relates to:** all previous ADRs

## Context

The decisions in 0001–0008 describe a game with no server, no accounts and no runtime external calls. What remains is where the code lives, what is committed, how it is deployed, and in what order it gets built — the parts that decide whether the plan survives contact with `npm run build`.

## Decision

### Routes

Three routes, because `/daily` and `/endless` are linkable and the share card should point somewhere:

```
/                landing (ADR 0008)
/daily           today's dive
/endless         a run
```

Summary is a phase inside the route, not a fourth route. Round state lives in the route component and is driven by a single hook.

### Modules

```
src/types/game.ts                 single source of truth, imported by app and script
src/lib/pool.ts                   PoolSource + StaticPoolSource + payload validation
src/lib/matching.ts               normalize, Damerau–Levenshtein, matchGuess
src/lib/scoring.ts                quotas, largest remainder, tier lookup
src/lib/seed.ts                   fnv1a32, mulberry32, deck draw
src/lib/timer.ts                  ceiling(q), GATE, constants
src/lib/storage.ts                versioned localStorage access
src/lib/share.ts                  buildShareText
src/hooks/usePsychillionGame.ts   reducer + wall clock + persistence
src/components/*                  presentational except GuessInput (draft + shake)
scripts/seed-pool.ts              CLI, --curated, --full, resumable
scripts/lib/*                     SPARQL, pageviews, rate limiter, cache
scripts/data/{allowlist,demonyms}.json
public/data/psychologists-pool.v{N}.json
```

`src/lib/scoring.ts` is imported by **both** the seed script and the unit tests; the client only reads precomputed `points`. TypeScript scripts run through **`tsx`** so they can import `src/` through the path alias.

### Scope

Endless ships in v1. Deferring it would ship a two-minute daily with no retention loop, and the engine is shared anyway.

### Repository

This directory is not yet a git repository. `git init`, then commit:

- `public/data/psychologists-pool.v*.json` — the artifact the deploy serves;
- `scripts/.cache/` — SPARQL and pageview responses, the only way to reproduce a tier calculation after the numbers move;
- `scripts/data/*.json` — allowlist and demonyms, reviewed by hand;
- everything else, except `node_modules`, `.next`, `.env*`.

### Deploy

Standard Next build on Vercel, **not** `output: 'export'`. Node 22 LTS, npm. `vercel.json` sets `Cache-Control: public, max-age=31536000, immutable` for `/data/(.*)` — `public/` is revalidated by default, which would waste the versioned filename.

### TypeScript

`strict`, plus `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`. Parallel arrays (`answerIds[i]` / `points[i]`) are the reason; assertions are confined to `src/lib/pool.ts`, where the payload shape is validated once.

### Build order

1. `git init`, scaffold with `create-next-app@latest` (App Router, TS, Tailwind, ESLint, `src/`).
2. Types + the four pure modules (`seed`, `scoring`, `matching`, `timer`) + their tests.
3. Seed script (structure → text → pageviews → prompts → QA), `--curated` first, full run in the background.
4. Hook + components + routes.
5. Polish: reduced motion, share text, empty states.
6. `npm run verify` (typecheck → lint → test → build) before calling it done.

If the full seed fails a QA gate, ship the `--curated` pool and treat the failure as a data bug, not a delivery blocker.

## Consequences

- The engine has one entry point (`usePsychillionGame`) and the math has one home (`src/lib/scoring.ts`), so daily, endless, practice and the seed cannot drift apart.
- Committing the cache makes the seed's output reproducible at the cost of a few MB in git; deleting it is always safe and only costs a re-fetch.
- Immutable caching means the pool filename **must** change with `poolVersion`; reusing a filename with new content would leave players on stale data for a year.

## Open questions

None. The design tree is closed.
