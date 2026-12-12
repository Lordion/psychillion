# 0002 — Layered answer matching, not raw fuzzy search

- **Status:** Accepted
- **Date:** 2026-12-12
- **Relates to:** [0001](0001-rarity-is-relative-to-the-prompt.md)

## Context

The player types a free-text name and presses Enter. Validation must accept the ways people actually write psychologists' names and reject everything else, deterministically, in the browser, with no network call.

A single `fuse.js` pass is not sufficient:

- A 0.25 threshold over full names rejects `Freud` for `Sigmund Freud` — the unmatched prefix is too long.
- At 0.2–0.25, fuzzy search over short strings accepts derivation suffixes: `Jung` vs `Jungian`, `Pavlov` vs `Pavlovian`, `Adler` vs `Adlerian`. Those are not people.
- Diacritics, particles, initials and punctuation fragment the match: `Pávlov`, `de Beauvoir`, `C. G. Jung`, `B.F. Skinner`.
- Two pool members can both match one input, and Fuse's score ordering is not a tie-break policy.

## Decision

Validation runs as an ordered pipeline over the **current prompt's answer pool only**. First match wins.

0. **Normalize** both sides: Unicode NFD, strip combining marks, lowercase, replace `&`/`and` equivalences, strip punctuation and periods, collapse whitespace, trim.
1. **Exact canonical name** → accept.
2. **Exact alias** from the compiled alias table (`skos:altLabel` variants, initials expansions, and the generated surname alias) → accept.
3. **Exact surname**, only if that surname belongs to exactly one member of this prompt's pool → accept. Surnames are stored per answer; uniqueness is evaluated at request time against the current pool, not baked in.
4. **Typo fallback** over canonical names and aliases. `fuse.js` is used only to **retrieve candidates** (`threshold: 0.4`, `ignoreLocation: true`, `minMatchCharLength: 4`, input ≥ 4 characters, `includeScore: true`); the accept/reject decision is a **Damerau–Levenshtein budget** over normalized strings — 1 edit for 4–8 characters, 2 for 9–14, 3 for 15+ — applied to the best token (surname) or the full name, requiring the matched token to be ≥ 60% of the input's length and the first letter to agree. Accept only if the candidate also beats the runner-up; otherwise ambiguous.
5. **Nothing matched** → the guess is either a name outside the pool, a real psychologist who does not satisfy this prompt, or ambiguous. These produce three distinct messages, because "not in this pool — keep guessing" teaches the player nothing when they typed a correct name for the wrong prompt.

**Why a threshold ratio cannot do this alone.** Fuse scores errors relative to *pattern* length: `frued` vs `freud` is 2/5 = 0.4, so it dies at 0.2; loosen to 0.4 and `lung` vs `jung` (1/4 = 0.25) accepts a person who does not exist. An absolute edit budget separates the two cases, and it is the only rule that behaves for a 5-letter surname and a 20-letter full name alike.

**Lookup structure.** Fuzzy matching runs only against the **current prompt's pool**. Wrong-prompt detection is a separate, exact lookup: the payload carries a global `Map<normalizedName | alias, answerId>`, so a miss inside the prompt pool that hits this map means "a real psychologist, but not valid for this prompt". This keeps typo tolerance pool-scoped — a typo can never resolve to an answer that isn't valid here — while still separating the three failure messages.

**Deliberate non-goals:** no phonetic matching (Soundex/Metaphone) — it produces confident wrong answers on a multilingual name set; no fuzzy matching against the global pool, ever.

**Determinism.** Any remaining tie resolves to the lowest numeric QID. The same input against the same prompt always yields the same outcome.

**Feedback.** A rejected guess shakes the input, flashes the message, and does **not** stop the timer. Wrong guesses cost time, never points.

## Consequences

- The compiled pool must carry, per answer: canonical name, normalized name, aliases, and surname. Normalization happens once at seed time; the client normalizes only the typed input.
- Surname-uniqueness is a runtime check against the prompt pool, so a surname can be acceptable in one prompt and ambiguous in another. This is intended: it prevents `Jung` from scoring when both `Carl Jung` and `Carl Gustav Jung` variants exist in the same pool.
- The matcher is a pure function over `(input, pool)` and is unit-tested directly: diacritics, initials, particles, derivation suffixes (`Jungian` must fail), cross-prompt validity, ambiguity, and tie-break stability.
- Because the pool is per prompt, a correct answer to a *different* prompt is reported as such. This is a deliberate teaching feature.
- No fuzzy match may ever cross a tier boundary silently: the reveal always shows the canonical name that was matched, so a lucky typo is visible.

## Open questions

- Whether to accept "last name + initial" (`S. Freud`) — recommended yes, generated at seed time, but it multiplies alias rows; confirm once the pool size is known.
