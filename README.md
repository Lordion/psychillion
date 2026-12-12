# Psychillion

An endless, ocean-depth psychologist trivia game. Seven prompts per dive, 25 seconds per prompt, rarer answers score deeper. Fully deterministic, no runtime AI.

## Stack

Next.js 16 (App Router) · React 19 · TypeScript (strict + `noUncheckedIndexedAccess`) · Tailwind CSS v4 · `motion` · `fuse.js` · Vitest. Static pool asset, `localStorage` for stats. No backend.

## Develop

```bash
npm install
cp .env.example .env.local   # add WIKIMEDIA_UA_CONTACT (your email)
npm run dev
```

The app runs against the committed pool in `public/data/`; you do not need to seed to play.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Next dev server |
| `npm run build` | Production build |
| `npm run seed` | Full ingestion (Wikidata + pageviews, ~40 min cold) |
| `npm run seed:curated` | Top 400 roster members only (~5 min) |
| `npm run test` | Unit tests for seed/scoring/matching/timer/share |
| `npm run verify` | typecheck → lint → test → build |

## Data

`scripts/seed-pool.ts` compiles `public/data/psychologists-pool.v{N}.json` and writes `src/data/pool-version.ts`.

- Cohort: Wikidata occupation union (psychologist + subclasses, psychoanalyst, psychotherapist) **filtered by human-curated English Wikipedia categories** — occupation alone includes Ted Bundy and Monica Lewinsky.
- Scored by trailing-12-month English Wikipedia pageviews (`agent=user`).
- Concepts, proponent prompts and the Filipino psychology layer come from curated JSON (`scripts/data/`), with explicit points for the Filipino set.
- Tiers are relative to each prompt's pool, allocated by largest remainder.
- Every answer carries a one-line note shown at the reveal.
- Requests use a 3 req/s limiter and a local, gitignored cache in `scripts/.cache/`. The compiled pool asset is what gets committed.

Design decisions live in `docs/adr/`; vocabulary in `docs/glossary.md`.

## Deploy

Standard Next build on Vercel. `vercel.json` marks `/data/*` immutable; the pool filename carries `poolVersion`, so a new seed must bump the version.
