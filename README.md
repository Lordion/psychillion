<div align="center">
  <img src="public/icons/icon-192.png" width="96" height="96" alt="Psychillion bubble logo" />
  <h1>Psychillion</h1>
  <p><strong>Endless psychologist trivia.</strong><br/>Seven prompts, twenty-five seconds each. The rarer the answer, the deeper you dive.</p>
  <p>
    <img alt="Next.js" src="https://img.shields.io/badge/Next.js-16.5-000000?logo=nextdotjs&logoColor=white" />
    <img alt="React" src="https://img.shields.io/badge/React-19-087EA4?logo=react&logoColor=white" />
    <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white" />
    <img alt="Tailwind CSS" src="https://img.shields.io/badge/Tailwind-4-06B6D4?logo=tailwindcss&logoColor=white" />
    <img alt="PWA" src="https://img.shields.io/badge/PWA-offline-5A0FC8" />
  </p>
</div>

![Psychillion](public/og.png)

Psychillion is a daily and endless trivia game built around one question: **how rare is the psychologist you can name?** Answers are scored by their position in each prompt's own answer pool, computed from twelve months of English Wikipedia pageviews. One point is ten metres; a perfect dive is 7,000 m.

> [!NOTE]
> Everything is deterministic and compiled ahead of time. There are no runtime LLM calls, no backend, and no accounts — prompts and rarity tiers are generated once by `npm run seed` and shipped as a static asset.

## Features

- **Daily dive** — the same seven prompts for everyone, seeded from `(UTC date, pool version)`.
- **Endless dive** — stages of seven, a 250-point gate, and three bubbles that burst on every miss.
- **Relative rarity** — six tiers from Plankton to One in a Krillion, computed per prompt, not globally.
- **Concepts, not just names** — "Name a contribution of Sigmund Freud" accepts any concept he built or extended.
- **A Filipino psychology layer** — Sikolohiyang Pilipino proponents and concepts such as *kapwa*, *pakikiramdam* and *utang na loob*.
- **Explanations** — every answer carries a one-line note, so a guess becomes a flashcard.
- **Ocean UI** — depth-reactive colour zones, a scrolling depth ruler and a spring-driven descent.
- **Installable and offline** — PWA manifest and a service worker that caches the shell and the pool.
- **No backend** — stats, streaks and runs live in `localStorage`.

## How it plays

| Tier | Points | Depth |
|---|---|---|
| Plankton | 10 | 100 m |
| Too Clever | 15 | 150 m |
| Schooler | 30 | 300 m |
| Rare | 60 | 600 m |
| Deep Cut | 85 | 850 m |
| One in a Krillion | 100 | 1,000 m |

- Seven prompts per dive, 25 seconds each. In endless, the ceiling drops one second every five questions after the seventh, floored at 10 s.
- **Every dive is two medium prompts plus five easy ones.** Medium means a school or field ("associated with psychoanalysis"); easy means a contribution question, a birth century, or the broad concept prompt. Specific awards, named universities and nationality prompts are hard and are not drawn in normal play.
- A **miss** is a timeout or a skip. It scores zero, bursts a bubble in endless and breaks the streak. Wrong guesses cost time, never a life.
- The daily is seven prompts with no bubbles. Endless ends when the gate is missed or the third bubble bursts.

## Architecture

```mermaid
flowchart LR
  WD[Wikidata SPARQL] --> SEED[scripts/seed-pool.ts]
  CAT[Wikipedia categories] --> SEED
  PV[Wikimedia pageviews] --> SEED
  CUR[concepts.json<br/>local.json] --> SEED
  SEED --> POOL[(psychologists-pool.vN.json)]
  POOL --> APP[Next.js static app]
  APP --> LS[(localStorage)]
```

`npm run seed` runs the pipeline once and compiles a versioned JSON asset:

1. **Cohort** — Wikidata occupations (psychologist + subclasses, psychoanalyst, psychotherapist), filtered by human-curated English Wikipedia categories. Occupation alone would include Ted Bundy and Monica Lewinsky.
2. **Signals** — trailing twelve months of pageviews per article and a sitelink tie-break.
3. **Prompts** — nationality, institution, field, award and century families, plus curated concepts and contributions.
4. **Tiers** — generated pools are sorted by pageviews and split by largest remainder; the Filipino layer uses curated points, because pageviews would rank a taught concept like *kapwa* as obscure.

The app never calls Wikidata or Wikimedia. It fetches one static file and plays.

## Tech stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16 (App Router), React 19 |
| Language | TypeScript, `strict` + `noUncheckedIndexedAccess` |
| Styling | Tailwind CSS v4 |
| Motion | `motion` (springs, depth zones, reveals) |
| Search | `fuse.js` + Damerau–Levenshtein budget |
| Icons | `lucide-react` + a custom bubble favicon |
| Tests | Vitest |
| Hosting | Vercel, fully static |

## Getting started

Requires **Node.js 22 or newer**.

```bash
git clone <your-repo-url> psychillion
cd psychillion
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The committed pool means you can play immediately — seeding is only needed if you want to regenerate the data.

To regenerate, add a Wikimedia-compliant contact to `.env.local`:

```bash
cp .env.example .env.local
# WIKIMEDIA_UA_CONTACT="you@example.com"
npm run seed
```

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Next.js dev server |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run seed` | Full ingestion (~20–40 min cold, ~3 min warm) |
| `npm run seed:curated` | Top 400 roster members only (~5 min) |
| `npm run assets` | Regenerate favicon, PWA icons and OG image |
| `npm run test` | Unit tests |
| `npm run verify` | `typecheck → lint → test → build` |

## The pool

The current asset is **v8**: 5,387 answers (5,325 people, 62 concepts), 269 prompts, scored over 2025-12-01 → 2026-11-30.

| Family | Prompts | Band |
|---|---|---|
| Contribution | 14 | easy |
| Century | 3 | easy |
| Concept (all + schools) | 8 | easy / medium |
| Field | 44 | medium |
| Filipino layer | 2 | easy / medium |
| Proponents | 16 | hard |
| Institution | 120 | hard |
| Award | 20 | hard |
| Nationality | 42 | hard |

Curation lives in [`scripts/data/`](scripts/data):

- `concepts.json` — 50 concepts with schools, notes and proponents.
- `local.json` — the Filipino set, with explicit point values (pageviews are not a meaningful rarity signal for it).
- `blocklist.json` — people whose notability is not psychology.
- `demonyms.json` — nationality adjectives.

## Project structure

```text
src/
  app/          routes, metadata, privacy, manifest, robots/sitemap
  components/   ocean, prompt, reveal, summary, depth gauge
  hooks/        game state machine, clock and persistence
  lib/          pool, matching, scoring, draw, seed, storage, share
  types/        shared game types
scripts/
  seed-pool.ts  ingestion CLI (full / --curated)
  lib/          SPARQL, pageviews, prompt generation, curated layer
  data/         concepts, Filipino layer, blocklist, demonyms
public/
  data/         compiled pool, one file per version
  icons/        PWA icons
  og.png        social card
  sw.js         offline shell
tests/          scoring, matching, draw, lives, timer, share
docs/           ADRs, glossary, runbook
```

## Testing

```bash
npm run verify
```

54 unit tests cover the load-bearing pure functions: tier allocation, deterministic seeds, the dive draw (2 medium + 5 easy, no repeats), answer matching (`Frued` passes, `Lung` and `Jungian` do not), bubbles (daily can never spend one), the timer ramp and the share text.

## Deploy

The app builds to static pages and runs on Vercel with no server:

1. Import the repository into Vercel (Node 22 or 24).
2. Set `NEXT_PUBLIC_SITE_URL` to the canonical origin so Open Graph and sitemap URLs are absolute.
3. Deploy. `vercel.json` marks `/data/*` immutable; the pool filename carries its version.

> [!IMPORTANT]
> Do not deploy a new pool version mid-day. The daily seed includes `poolVersion`, so players who have not opened the game yet would get a different set of seven than those who already played. Re-seed and deploy at 00:00 UTC (08:00 Manila), or accept the split.

> [!TIP]
> Install it from the browser menu. After the first load the service worker caches the shell, the hashed chunks and the pool, so a daily works offline.

## Documentation

- [Architecture decisions](docs/adr) — eleven ADRs from rarity model to the Filipino layer.
- [Glossary](docs/glossary.md) — dive, stage, tier, bubble, contribution.
- [Runbook](docs/runbook.md) — deploy, monthly re-seed, content edits, PWA verification.

---

Roster and pageview data come from Wikidata and Wikimedia, released under CC0. Psychillion is not affiliated with the Wikimedia Foundation.
