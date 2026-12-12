# Glossary

The project's domain language. If a term here disagrees with the code, one of them is wrong.

| Term | Meaning |
|---|---|
| **Pool** | The compiled dataset produced by `npm run seed`: every psychologist, every prompt, every answer's point value. Identified by `poolVersion`. |
| **Psychologist** | An answer entity: one human, one Wikidata QID, one English Wikipedia article, one canonical name plus aliases. |
| **Prompt** | A question shown to the player ("Name an Austrian psychologist") plus its **answer pool** — the subset of psychologists that satisfy it. |
| **Answer pool** | The set of valid answers for one prompt. Minimum 12, else the prompt is discarded. Tiers are computed within it. |
| **Dive** | One block of seven prompts. A daily dive is the whole game; in endless, a dive is one **stage**. |
| **Stage** | An endless-mode dive. Clearing its gate starts the next stage. |
| **Run** | A whole endless session: a chain of stages ending at the first failed gate. Depth accumulates across stages. |
| **Gate** | The stage pass mark, 250 pts (= 2,500 m) out of 700. Miss it and the run ends. |
| **Bubble** | One of three lives in an endless run. A miss bursts one; at zero the run ends, whatever the gate says. |
| **Zone** | A depth band with its own colour: epipelagic (0–200 m), mesopelagic (200–1,000 m), bathypelagic (1,000–4,000 m), abyssal/hadal (4,000 m+). |
| **Plunge** | The 1.2 s particle surge and vertical stretch when a valid guess reveals a tier. |
| **Concept** | An answer that is an idea (classical conditioning, kapwa), not a person. Has no surname and never uses the surname matcher. |
| **Proponent prompt** | "Name a psychologist who developed or extended X". Pool is the curated proponent list; minimum four answers. |
| **Curated layer** | Hand-authored answers and prompts (concepts, Filipino canon) with curated points, outside the pageview pipeline. |
| **Note** | The one-line explanation shown under an answer at the reveal and in the summary. |
| **Difficulty** | Easy/Medium/Hard label on a prompt, derived at seed time from family and pool size. Informational, never scored. |
| **Skip** | Abandon a live prompt for 0 points. Behaves as a miss: bursts a bubble in endless and breaks the streak. |
| **Local set** | The Filipino psychology layer: four proponents and twelve concepts, marked `origin: "PH"`. |
| **Depth** | `points × 10 m`. The game's unit of score. A perfect dive is 7,000 m. |
| **Tier** | One of six rarity bands (Plankton → One in a Krillion) computed per prompt from pageview rank. Carries a point value. |
| **Rank** | An answer's position inside its prompt's pool, 1 = most viewed. Shown in the reveal. |
| **Miss** | A prompt that timed out. Worth 0 pts; the reveal shows three sample answers. |
| **Reveal** | The post-answer state: canonical name, rank, tier badge, points, depth change. |
| **Alias** | An additional accepted string for an answer: a Wikidata `altLabel`, an initials variant, or the surname when it is unique inside the prompt's pool. |
| **Surname alias** | An alias derived from the last token of the canonical name, accepted only when no other member of the same prompt's pool shares that surname. |
| **Seed** | The deterministic integer that selects a dive's prompts: `fnv1a32(date + ":" + poolVersion)`, expanded by `mulberry32`. |
| **Pool version** | Integer identity of a compiled pool. Part of every stored daily result and every seed. |
| **Global index** | Exact (non-fuzzy) map from normalized name/alias to answer id, across the whole pool. Used only to tell "wrong prompt" apart from "not a psychologist". |
| **Timer ceiling** | The per-question time limit. 25.0 s baseline; endless reduces it by 1 s every 5 questions after the first seven, floored at 10.0 s. |
| **Ramp** | The endless-mode reduction of the timer ceiling over a run. Never resets. Does not apply to the daily. |
| **Streak** | Consecutive daily dives completed (daily) or consecutive prompts answered without a miss (endless). Always qualified by which one is meant. |
| **Practice run** | A replay of a daily whose scored attempt is already recorded. Never updates stats or streaks. |
