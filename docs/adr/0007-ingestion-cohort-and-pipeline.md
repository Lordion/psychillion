# 0007 — Ingestion cohort, two-phase fetch, and fail-closed validation

- **Status:** Accepted
- **Date:** 2026-12-12
- **Relates to:** [0001](0001-rarity-is-relative-to-the-prompt.md), [0003](0003-pool-compilation-and-determinism.md), [0006](0006-prompt-generation-and-reveal.md)

## Context

Measured on 2026-12-12:

- `occupation: psychologist` (`Q212980`) with an English Wikipedia sitelink: **6,667** entities (8,120 including `P279*` subclasses).
- But **Freud, Pavlov, Horney and Beck are not `occupation: psychologist`.** Freud is a psychoanalyst, neurologist and essayist; Pavlov a physiologist; Horney a psychiatrist/psychoanalyst; Beck a psychiatrist.
- Psychiatrist `Q211346` alone is 2,500 entities; psychoanalyst `Q3410028` 634; psychotherapist `Q1900167` 680.
- The pageviews per-article endpoint returns 12 contiguous monthly points for `en.wikipedia / all-access / user` (Freud: 1,562,380 views, 2025-12-01 → 2026-11-30). Missing title → 404; a range including the current month → 400.
- A single SPARQL query with a **correlated sitelink count** times out at 60 s (cartesian product). A subquery, or the direct `wikibase:sitelinks` predicate, returns 200 entities in ~10 s.

## Decision

### Cohort

The roster is the **union of**:

- `wdt:P106/wdt:P279* wd:Q212980` (psychologist and subclasses), plus
- psychoanalyst `Q3410028`, plus
- psychotherapist `Q1900167`,

**plus a committed allowlist** (`scripts/data/allowlist.json`) for canonical figures the ontology misses — starting with Ivan Pavlov `Q42985` and Aaron Beck `Q302849`, extended only when the QA report surfaces someone a player would consider indisputably a psychologist.

Psychiatrists as a bulk class are **excluded**: 2,500 of them dilutes every prompt and turns "psychologist" into a lie. Individual psychiatrists enter only via the allowlist.

### Category gate

Occupation is not trustworthy on its own. Measured during implementation, Wikidata classifies **Ted Bundy, Monica Lewinsky, Ben Carson, Noam Chomsky and David Copperfield** with psychology-adjacent occupations (Bundy and Lewinsky literally carry `occupation: psychologist`). A game that answers "the most famous American psychologist" with Ted Bundy is dead.

So an entity enters the roster only if its English Wikipedia article carries a category matching `psychologists|psychoanalysts|psychotherapists` — a human-curated signal — **or** it is on the allowlist. Measured 2026-12-12: 8,121 cohort entities → **3,175** roster members. The category check also drops commercial "psychologists" whose only psychology category is tangential.

Every entity must additionally have an enwiki sitelink.

**Category pagination is load-bearing.** `cllimit=max` caps a single API *response* at 500 categories, not a single title. A 50-title batch routinely needs several responses; the fetch follows the `continue` token and merges the pages. Without that loop, notable people whose categories landed on page two were silently dropped from the roster — the first full seed lost Bandura, Erikson, Zimbardo, Neisser, Ainsworth and Cronbach. Any future category request must page, or use batches small enough that one response covers them.

### Names

- **Canonical name = enwiki title** with parenthetical disambiguation stripped (`John Smith (psychologist)` → `John Smith`). Wikidata's English label is aliased. This matters: Fromm's label is literally `Erick Fromm`.
- Aliases = Wikidata label + all `skos:altLabel`s + surname + initials variants (`S. Freud`, `S Freud`), all normalized at seed time.
- Surname is derived from the canonical name, stripped of particles only when unambiguous (`de Beauvoir` keeps `Beauvoir` and `de Beauvoir`).

### Two-phase fetch

1. **Structure, via SPARQL**, paged by QID (`ORDER BY ?item LIMIT 200`, ~45 pages): occupation membership, `P27`, `P69`, `P108`, `P101`, `P135`, `P166`, `P569`/`P570`, and **`wikibase:sitelinks`** directly. No correlated joins, no `GROUP_CONCAT` of labels.
2. **Text, via `wbgetentities`**, 50 QIDs per call: labels, aliases, sitelinks (enwiki title). ~180 calls. This also sidesteps label truncation and ordering quirks of `GROUP_CONCAT`.

### Pageviews

- `per-article/en.wikipedia/all-access/user/{title}/monthly/{start}/{end}`, window = the **12 most recent complete months** (currently `20251201`–`20261130`). Never include the current month (400).
- `agent=user` (bot traffic excluded).
- Sum the months returned. Require **≥ 6 of 12** months, else drop the entity (a renamed article leaves a partial series; a partial series is a data artifact, not obscurity — see [0001](0001-rarity-is-relative-to-the-prompt.md)).
- 404 → drop the entity.

### Rate limits and resumability

- **User-Agent is mandatory and personal.** Wikimedia requires a reachable contact; the script sends `PsychillionSeeder/1.0 (<contact>)`, where the contact comes from `WIKIMEDIA_UA_CONTACT` in `.env.local` (gitignored). The script exits with an explicit message if it is unset. A fake `.local` address would violate the policy, and a hardcoded real address would sit in public git history forever.
- One global **token bucket at 3 req/s** (~180/min, under the 200/min line), plus a ~350 ms pause between batches, plus `Retry-After` handling on 429.
- Every SPARQL page, entity response and pageview response is cached (`.cache/`), keyed by `title@window`. A crash at minute 30 costs nothing; a second run in the same month is near-instant.
- The cache is **gitignored** (22 MB of derived JSON), so the compiled pool asset is the committed artifact and the unit of reproducibility. Re-seeding refetches; it does not change a published pool version.

### Validation — fail closed

The script exits non-zero and writes nothing unless:

- ≥ **8,000** answers survive;
- every shipped prompt has ≥ 12 answers **and all six tiers non-empty**;
- no duplicate enwiki titles;
- duplicate canonical names are resolved (keep the higher `sitelinks`, alias the other);
- every answer has ≥ 6 pageview months;
- the report prints the 20 largest and 20 smallest prompt pools for human review.

### Refresh

Monthly, after the pageview month closes. Bump `poolVersion`, never mid-day, and **keep the previous asset** in `public/data/` for one deploy so a bad seed is rolled back by redeploying, not re-running.

### Starter pool

`--curated` runs the *same* pipeline — cohort, category gate, facets, pageviews — then keeps the **top 400 roster members by sitelink count** and emits a genuine 15+ prompt pool in about five minutes. Tiers are never hand-assigned; the fallback is real data, just a smaller cohort.

## Consequences

- The cohort rule is explicit, documented, and has an exception list with a review process, instead of an invented "feels like a psychologist" filter.
- The seed is a ~35–40 minute cold run that is safe to interrupt and cheap to repeat.
- The QA gates make a bad seed a build failure rather than a silent content regression.
- `wikibase:sitelinks` is only used as a tie-break, so a change in its semantics cannot affect scoring, only deterministic ordering.
