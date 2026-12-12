import { describe, expect, it } from "vitest";

import { DIVE_QUOTA, drawDive } from "@/lib/draw";
import type { Prompt, PromptDifficulty } from "@/types/game";

function prompt(id: string, difficulty: PromptDifficulty): Prompt {
  return {
    id,
    text: id,
    family: "field",
    difficulty,
    answerIds: [],
    points: [],
    tierCounts: [0, 0, 0, 0, 0, 0],
  };
}

const pool: Prompt[] = [
  ...Array.from({ length: 10 }, (_, index) => prompt(`h${index}`, "hard")),
  ...Array.from({ length: 20 }, (_, index) => prompt(`e${index}`, "easy")),
  ...Array.from({ length: 20 }, (_, index) => prompt(`m${index}`, "medium")),
];

function count(prompts: readonly Prompt[], difficulty: PromptDifficulty): number {
  return prompts.filter((entry) => entry.difficulty === difficulty).length;
}

describe("drawDive", () => {
  it("draws seven unique prompts", () => {
    const dive = drawDive(pool, 1234, DIVE_QUOTA);
    expect(dive).toHaveLength(7);
    expect(new Set(dive.map((entry) => entry.id)).size).toBe(7);
  });

  it("builds every dive from two medium and five easy prompts", () => {
    for (const seed of [1, 2, 3, 99, 12345]) {
      const dive = drawDive(pool, seed, DIVE_QUOTA);
      expect(count(dive, "medium")).toBe(2);
      expect(count(dive, "easy")).toBe(5);
      expect(count(dive, "hard")).toBe(0);
    }
  });

  it("still honours an explicit hard quota when asked", () => {
    for (const seed of [1, 2, 3, 99, 12345]) {
      const dive = drawDive(pool, seed, { hard: 1, medium: 2 });
      expect(count(dive, "hard")).toBe(1);
      expect(count(dive, "medium")).toBe(2);
      expect(count(dive, "easy")).toBe(4);
    }
  });

  it("is deterministic for a seed", () => {
    expect(drawDive(pool, 77, DIVE_QUOTA).map((entry) => entry.id)).toEqual(
      drawDive(pool, 77, DIVE_QUOTA).map((entry) => entry.id),
    );
  });

  it("avoids prompts already used in the run", () => {
    const first = drawDive(pool, 500, DIVE_QUOTA).map((entry) => entry.id);
    const second = drawDive(pool, 501, {
      ...DIVE_QUOTA,
      exclude: new Set(first),
    });
    for (const id of first) expect(second.map((entry) => entry.id)).not.toContain(id);
  });

  it("never exceeds an explicit hard cap", () => {
    for (const seed of [1, 7, 42, 1000]) {
      expect(count(drawDive(pool, seed, { hard: 2 }), "hard")).toBeLessThanOrEqual(2);
    }
  });
});
