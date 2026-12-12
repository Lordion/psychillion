# 0006 — Prompt generation, phrasing, and what the reveal shows

- **Status:** Accepted
- **Date:** 2026-12-12
- **Relates to:** [0001](0001-rarity-is-relative-to-the-prompt.md), [0007](0007-ingestion-cohort-and-pipeline.md)

## Context

Prompts are generated mechanically from Wikidata facets. Mechanical generation produces three failure modes: prompts that are *arguable* (a player can name someone who semantically satisfies the question but isn't in the pool), prompts that are *unreadable* (database language, country codes), and prompts that *dominate the deck* because one facet has hundreds of members.

## Decision

### Families and caps

Five families, each generated only where the resulting pool has at least 12 answers:

| Family | Source | Template |
|---|---|---|
| Nationality | `P27` | `Name an Austrian psychologist` / `Name a psychologist from Austria` |
| Studied | `P69` | `Name a psychologist who studied at Harvard University` |
| Worked | `P108` | `Name a psychologist who worked at Harvard University` |
| Field | `P101` ∪ `P135` | `Name a psychologist associated with Psychoanalysis` |
| Award | `P166` | `Name a psychologist who won the Nobel Prize in Physiology or Medicine` |
| Century | `P569` | `Name a psychologist born in the 1800s` |

- **Demonyms** come from a committed map (`scripts/data/demonyms.json`) covering the head of the distribution by pool size; the tail falls back to `from {country}`. Demonyms are reviewed once, not generated.
- **Centuries use birth year** and say so in the text. Wikidata has no "active period"; "19th-century psychologist" invites an argument, "born in the 1800s" does not.
- **Studied and worked stay separate.** `P108` is employer, not "taught"; merging the two silently excludes researchers and administrators. Merge only if one variant falls below 12.
- **No root prompt.** `Name a psychologist` has no wrong answers and therefore no puzzle.

### Selection

- Dedupe by **answer set**: two prompts with identical `answerIds` are the same puzzle; keep the one with the more legible text (nationality > field > institution > award > century), then the shorter.
- Rank candidates by pool size, take the **top 250**, with per-family caps (80 nationality, 60 studied, 60 worked, 60 field, 20 award, 30 century) so no facet floods the deck. Selection is deterministic: pool size desc, then prompt id asc.
- Award prompts mostly fail the 12-answer minimum. That is expected; they die at seed time and cost nothing at runtime.
- Prompts **may share answers**. Forbidding overlap would remove exactly the best prompts.

### Reveal

The reveal shows two numbers, because they teach different things:

- **`#3 of 41 in this prompt`** — the rank that determined the points.
- **`412k views · 12 mo`** — the raw fact.

No global rank across all psychologists: `#1,204 of 3,200` is noise the player cannot act on.

## Consequences

- Prompt text is a pure function of the facet label and the family, so the same pool version always produces byte-identical prompt text (important for share cards and for the daily being reproducible).
- The demonym map is a reviewed, committed artifact. A wrong demonym is a content bug fixed by editing one JSON file and re-seeding, not by changing code.
- The 250-prompt budget fixes the payload size, which is the constraint behind the lazy asset in [0003](0003-pool-compilation-and-determinism.md). Endless needs 77 unique prompts before its first reshuffle; 250 leaves ~3 full cycles.
- Answer overlap means a player can reuse a name across prompts in the same round. Accepted: it is worth full points again, and it rewards knowing *why* the person fits.
