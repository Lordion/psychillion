# 0001 — Rarity is relative to the prompt, bucketed by percentile

- **Status:** Accepted
- **Date:** 2026-12-12
- **Supersedes:** —
- **Relates to:** [0003](0003-pool-compilation-and-determinism.md)

## Context

Psychillion scores a guess by how *rare* it is. There are two coherent ways to define rarity:

1. **Absolute fame.** Compute one global score per person (e.g. trailing-12-month Wikipedia pageviews) and map fixed thresholds to tiers. A name is worth the same points in every prompt.
2. **Relative to the prompt.** Compute a percentile *within the answer pool of the prompt being asked*. A name is worth different points in different prompts.

Absolute rarity is simpler to explain and makes tier badges intrinsic to a person. It also collapses the game: a fixed handful of ultra-obscure names becomes the universal 100-point answer, and every prompt is solved the same way.

Relative rarity makes each prompt its own puzzle, gives every prompt a meaningful "rarest possible answer", and removes the universal-answer exploit. The cost is that the same person can be worth 10 points in one prompt and 100 in another, and that scores are only meaningful together with the prompt.

## Decision

1. **Every prompt owns an answer pool.** Points are a function of an answer's rank *within that pool*, never of its global fame.
2. **Ordering.** Rank by trailing-12-month English Wikipedia pageviews, descending, with `agent=user` (bot traffic excluded). Ties break by `sitelinkCount` desc, then numeric Wikidata QID asc, so ordering is stable across re-runs.
3. **Six tiers** by target share of the pool:

   | Tier | Share | Points | Label |
   |---|---|---|---|
   | 1 (most viewed) | top 15% | 10 | Plankton |
   | 2 | 15–30% | 15 | Too Clever |
   | 3 | 30–55% | 30 | Schooler |
   | 4 | 55–80% | 60 | Rare |
   | 5 | 80–92% | 85 | Deep Cut |
   | 6 (least viewed) | bottom 8% | 100 | One in a Krillion |

4. **Integer allocation by largest remainder.** Percentages do not produce integer headcounts. Compute each tier's exact quota, floor it, then distribute the remaining seats to the largest fractional remainders (ties broken by tier order, shallow to deep). The top and bottom tiers are guaranteed at least one member when the pool has at least 6 answers.

   Worked example, `n = 12`, quotas `1.8 / 1.8 / 3.0 / 3.0 / 1.44 / 0.96` →
   floors `1 / 1 / 3 / 3 / 1 / 0` (9 seats) → remainders `.8 / .8 / 0 / 0 / .44 / .96` →
   the three spare seats go to `.96` (tier 6), then `.8` (tier 1), then `.8` (tier 2) →
   final `2 / 2 / 3 / 3 / 1 / 1`.

5. **No data is not rarity.** A psychologist whose article yields no pageview data is removed from prompt generation rather than scored as 0, because a missing measurement is a data gap, not obscurity.
6. **Minimum pool size.** A prompt with fewer than 12 valid answers is discarded.
7. **Depth is derived, never stored.** `depth = points × 10 m`. A perfect dive is `700 pts = 7,000 m`.

## Consequences

- The summary screen must show, for each prompt, both the player's answer and that prompt's rarest answer — valuation only makes sense per prompt.
- Tier badges are per-prompt, so the same badge can mean different points on the same day. The badge always renders next to its point value.
- The pool must carry, per prompt, the precomputed tier boundaries (or the per-answer point value), so the client never re-derives ranks.
- Only the *relative order* matters, so pageview refreshes reshuffle tiers whenever the pool is regenerated. Past dailies are therefore only reproducible within one pool version — see [0003](0003-pool-compilation-and-determinism.md).
- Re-tuning the point schedule or the gate is a single constants file plus a re-seed, not a code rewrite.

## Open questions

- Absolute calibration of the endless gate (250 pts / stage) against a real pool — pending the first full seed.
- Whether the `Too Clever` label survives contact with players; it currently describes the second-most-famous bucket, which reads as "clever" but scores 15.
