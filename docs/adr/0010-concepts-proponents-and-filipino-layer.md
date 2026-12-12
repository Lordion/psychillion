# 0010 — Concepts, proponent prompts, and the Filipino layer

- **Status:** Accepted
- **Date:** 2026-12-12
- **Relates to:** [0001](0001-rarity-is-relative-to-the-prompt.md), [0006](0006-prompt-generation-and-reveal.md), [0007](0007-ingestion-cohort-and-pipeline.md)

## Context

The generated pool contains **people**, selected by Wikidata occupation and English Wikipedia categories, scored by pageviews. That answers "who is obscure?" but not "what is the concept, and who built or extended it?" — the thing a psychology student is actually examined on.

Two gaps forced a curated layer:

1. **Concepts are not people.** Classical conditioning, cognitive dissonance and the Big Five are the vocabulary of the field; a pool of names cannot ask about them.
2. **Filipino psychology is invisible to the pipeline.** Measured: 0 Filipino psychologists in the 399-answer curated pool, no `nat:Q928` prompt. Sikolohiyang Pilipino figures have neither the pageview volume nor the 12-answer nationality pools the generator needs. Pageviews would also score `kapwa` as "obscure" when it is the first thing a Filipino student is taught.

## Decision

### Answer kinds

`Answer.kind` is `"person"` or `"concept"`, and `Answer.note` carries a one-line explanation. Concepts have an empty surname so the surname layer of [the matcher](0002-layered-answer-matching.md) can never fire on them.

### Concept catalogue

`scripts/data/concepts.json` lists 48 concepts, each with label, English Wikipedia title, school, a hand-written note, aliases, and proponents. In generated prompts a concept is scored by its **own article's pageviews**, like a person.

Three prompt shapes come from it:

| Shape | Text | Floor |
|---|---|---|
| All concepts | `Name a well-known psychology concept` | 12 |
| School | `Name a concept from psychoanalysis` | 5 |
| Proponents | `Name a psychologist who developed or extended Attachment theory` | 3 |
| Contribution | `Name a contribution of Sigmund Freud to psychology` | 2 |

The **contribution** shape inverts the graph: the prompt names a person and accepts any concept they developed or extended. It is the easy educational band, and it gives Freud, Skinner and the rest more than one correct answer.

"Developed or extended" is deliberate: the pool includes the originator and the people who carried the idea further, which is what the student needs to know.

### Filipino layer

`scripts/data/local.json` holds four people (Enriquez, Lagmay, Bulatao, Pe-Pua) and twelve concepts (kapwa, pakikipagkapwa, pakikisama, hiya, utang na loob, bahala na, amor propio, dangal, kagandahang-loob, pagmamalasakit, pakikiramdam, pakikibaka), with two prompts:

- `Name a proponent of Sikolohiyang Pilipino`
- `Name a psychology concept that originated in the Philippines`

These answers carry **curated point values**, which is the one exception to [0001](0001-rarity-is-relative-to-the-prompt.md). Pageviews cannot rank a canon that has almost no pageviews; an instructor's judgement of what a student should know is the better signal at this size. `origin: "PH"` marks them, and QA skips the pageview requirement.

### Floors and points are per layer

- **Generated prompts keep the 12-answer floor and pageview tiering.**
- **Curated prompts allow 4 answers** and carry explicit points, because a proponent set is naturally four to seven names. A prompt with four answers cannot fill six tiers; the reveal's rank lookup already tolerates empty tiers.
- Local answers have `views12m: 0` and are excluded from the "no pageviews" QA gate by origin, not by a special case in the app.

### Notes

- Generated people get their **Wikidata description** ("Austrian psychiatrist and founder of psychoanalysis").
- Concepts and the Filipino layer get a **hand-written note**.
- The note is shown at the reveal and repeated in the summary, so a guess becomes a flashcard either way.

## Consequences

- The pool is no longer homogeneous: some answers are pageview-scored, some curated. The `origin` field is the only place that distinction matters.
- `concepts.json` and `local.json` are **content, reviewed like copy**, not regenerated like the roster. A wrong note is fixed by editing one JSON file and re-seeding.
- Proponent prompts are bounded by the roster: in the 399-answer curated pool only three concepts have four roster proponents; the full seed materially improves that.
- The Filipino set is deliberately small. It is a starting canon for classroom use, and should be reviewed by a Filipino psychology instructor before it is presented as authoritative.
- The 12-answer floor is now a property of the generated layer, not a global invariant. Any future family must declare which layer it belongs to.

## Open questions

- Whether to add a `topic` tag per prompt (Personality, Abnormal, Assessment…) for a study mode.
- Whether to attach a key study, date, or textbook reference to each concept note.
