# 0008 — Shell: landing screen, visual ladder, failure states

- **Status:** Accepted
- **Date:** 2026-12-12
- **Relates to:** [0005](0005-client-surface-mobile-a11y-share.md), [0006](0006-prompt-generation-and-reveal.md)

## Context

The game has no accounts, no feed and no navigation. Everything the player needs outside a round fits on one screen: today's dive, endless, and their history. The visual system has to make six rarity tiers legible at a glance without relying on colour alone, and the whole thing has to work before the pool has loaded or when it fails to load.

## Decision

### Landing screen

- **Daily card**: streak, `next dive in HH:MM`, primary CTA. If today is already scored, the card shows the result and offers *practice*.
- **Endless card**: best stage, best depth, CTA.
- **Stats row**: dives completed, best depth, perfect dives.
- **Tier histogram**: six bars, one per tier, counting the player's answers. It is the game's only progression system and the only reason to keep playing after the daily.
- **How to play** sheet: the tier table, the `points × 10 m` rule, and the endless ramp. The ramp is unguessable, so it must be stated.
- Empty state is a real state: first visit renders zeros and the CTA, never a broken histogram.

### Palette

Grey → blue → indigo → cyan → magenta, gaining glow as rarity rises:

| Tier | Colour |
|---|---|
| Plankton | `#94a3b8` |
| Too Clever | `#7dd3fc` |
| Schooler | `#38bdf8` |
| Rare | `#6366f1` |
| Deep Cut | `#22d3ee` |
| One in a Krillion | `#f472b6`, glow `#fbbf24` |

Background `#040d1a`, cards `#0b1e36`. Tier is always accompanied by its label and point value, so colour is decoration, never information.

### Background

- **Continuous zone interpolation.** The gradient is interpolated between exact stops: epipelagic `#0ea5e9 → #0284c7` (0–200 m), mesopelagic `#0369a1 → #075985` (200–1,000 m), bathypelagic `#0f172a → #020617` (1,000–4,000 m), abyssal `#030712 → #02040a` (4,000 m+). A sun glow and angled rays fade out by 900 m; a cyan/violet bioluminescent glow fades in from 2,500 m.
- **Depth ruler.** A vertical strip on the left edge with a tick every 250 m and a label every 1,000 m, plus zone dividers at 200 m / 1,000 m / 4,000 m / 6,000 m. The strip is translated upward by the depth spring with the current depth pinned to a fixed 120 px indicator, so descending visibly drags the zone labels past the player.
- **Three particle layers.** Near bubbles (6–13 px, fade by ~1,100 m), mid bubbles (3–6 px, fade by ~950 m), and bioluminescent plankton specks (fade in from ~800 m), each at a different size, speed and opacity.
- **Descent surge.** On a *hit* (`isDiving`), each layer runs a 1.2 s one-shot plunge — translate up with a slight `scaleY` stretch — so a 1,000 m answer feels like the camera dropping, not just a number changing. It is a CSS keyframe class toggled by state, not an animation loop.
- **One spring.** The depth number, the gauge bar, the ruler transform and the gradient stops all read from the same `useSpring` (stiffness 60, damping 18). A single answer moves all four together.
- **No canvas, no WebGL.** Gradients, opacity and transforms only.
- `prefers-reduced-motion` freezes bubbles, rays, specks and the plunge, and makes every value change instant.

### Icons

- UI glyphs come from `lucide-react`, never from text symbols: `ArrowLeft` for back, `Play` for start, `Droplet` for bubbles, tier icons (`Sparkles`, `Brain`, `GraduationCap`, `Gem`, `Waves`, `Crown`) for the six tiers.
- Emoji survive in exactly one place: the copied share grid, where they are the share format itself.

### Failure and loading states

- Skeleton while the pool loads; input is disabled until it is ready.
- Fetch failure → explicit message plus retry button. Never a mounted game with an empty answer pool.
- A stale pool (older `poolVersion` than the asset) is not an error; it is the version the daily was seeded from.

### Telemetry

**None in the MVP.** No cookies, no consent banner, no third-party script. A single no-op `track(event: string, props?: Record<string, unknown>)` seam exists so instrumentation can be added later without touching call sites.

## Consequences

- One screen means the daily/endless choice is one tap, and shareable URLs remain short.
- The histogram is cheap to compute from `localStorage` at render and doubles as a debugging view of the player's knowledge.
- Stating the ramp in "How to play" is load-bearing for fairness; hiding it would make the difficulty curve feel like a bug.
