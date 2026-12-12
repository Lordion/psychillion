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

- Base: layered CSS radial gradients.
- Two or three blurred, slow-drifting bioluminescent blobs on 40–60 s `motion` loops.
- Depth rail: a fixed layer translated by `depth / 7000`, with markers at 0 m / 1,000 m / 3,000 m / 7,000 m.
- **No canvas, no WebGL.** These are transforms and opacity; the GPU cost of a shader is not justified by two drifting blobs.
- `prefers-reduced-motion` freezes the blobs and makes the rail jump instead of tween.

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
