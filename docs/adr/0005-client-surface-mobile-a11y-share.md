# 0005 — Client surface: tap to start, reduced motion, spoiler-free share

- **Status:** Accepted
- **Date:** 2026-12-12
- **Relates to:** [0004](0004-run-model-timer-and-persistence.md)

## Context

The game lives or dies on mobile: a 25-second timer, a text input, a virtual keyboard, and a modal that must remain visible while the keyboard is open. It also has three output surfaces that must not fight each other: the live descent, the reveal, and the share card.

Two browser facts constrain the design: `autoFocus` is ignored without a user gesture on several mobile browsers, and `100vh` is wrong when a URL bar or keyboard is present.

## Decision

### Input and layout

1. **The round begins with an explicit "Begin dive" tap**, which is also where focus is requested. No reliance on `autoFocus`.
2. Input attributes: `enterKeyHint="send"`, `autoCapitalize="characters"`, `autoCorrect="off"`, `autoComplete="off"`, `spellCheck={false}`, `inputMode="text"`, with a visually hidden `<label>` and the prompt wired via `aria-describedby`.
3. **Submit blurs the input** so the reveal is visible above the keyboard.
4. Layout uses `100dvh` and safe-area insets. The depth gauge is a **top bar on mobile** and a **left rail on desktop**. No horizontal scroll at 320 px.

### Motion and announcement

5. `prefers-reduced-motion` replaces the descent animation with an instant value change plus a crossfade. Nothing essential is conveyed by motion.
6. The reveal is `aria-live="polite"`; a rejected guess is `aria-live="assertive"`. The countdown is `role="timer"` and announces at **10 s, 5 s and 0 s only** — a region firing every 100 ms is unusable with a screen reader.
7. Tier is never colour-only: badge = label + emoji + point value. Focus is trapped in the modal and restored to the input (or the next-prompt button) on close.

### Share card

8. One glyph per prompt, spoiler-free (no names, no prompt text):

   | Tier | Glyph |
   |---|---|
   | Plankton | 🫧 |
   | Too Clever | 🐠 |
   | Schooler | 🐟 |
   | Rare | 🦑 |
   | Deep Cut | 🦈 |
   | One in a Krillion | 🐋 |
   | Miss | ⬛ |

9. Header line: `Psychillion #123 · 4,320 m` for the daily, `Psychillion Endless · Stage 4 · 12,480 m` for a run. Then the seven glyphs, then the URL.
10. Copy uses `navigator.clipboard.writeText` with a hidden-textarea `document.execCommand("copy")` fallback for non-secure contexts, and reports success/failure inline rather than silently.

## Consequences

- The reveal can never be a bottom sheet on mobile; it must fit the area above the keyboard.
- Every animation needs a static twin, which is also what the screenshot tests and reduced-motion users see.
- The share text is a stable, testable string builder (`buildShareText(result)`), unit-tested against a fixed fixture so the format cannot drift between releases.
- Emoji rendering differs across platforms (Windows in particular). The glyphs are decorative; the text carries the score.

## Open questions

- Whether the reveal should offer a "next" button as the primary control on touch (recommended) with auto-advance only on desktop.
