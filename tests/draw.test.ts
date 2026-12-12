import { describe, expect, it } from "vitest";

import { drawDive, hardCountForStage } from "@/lib/draw";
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

function hardCount(prompts: readonly Prompt[]): number {
  return prompts.filter((entry) => entry.difficulty === "hard").length;
}

describe("drawDive", () => {
  it("draws seven unique prompts", () => {
    const dive = drawDive(pool, 1234, 1);
    expect(dive).toHaveLength(7);
    expect(new Set(dive.map((entry) => entry.id)).size).toBe(7);
  });

  it("guarantees exactly one hard prompt when asked", () => {
    for (const seed of [1, 2, 3, 99, 12345]) {
      expect(hardCount(drawDive(pool, seed, 1))).toBe(1);
    }
  });

  it("draws no hard prompts when asked for none", () => {
    for (const seed of [1, 2, 3, 99, 12345]) {
      expect(hardCount(drawDive(pool, seed, 0))).toBe(0);
    }
  });

  it("is deterministic for a seed", () => {
    expect(drawDive(pool, 77, 1).map((entry) => entry.id)).toEqual(
      drawDive(pool, 77, 1).map((entry) => entry.id),
    );
  });

  it("avoids prompts already used in the run", () => {
    const first = drawDive(pool, 500, 1).map((entry) => entry.id);
    const second = drawDive(pool, 501, 1, new Set(first));
    for (const id of first) expect(second.map((entry) => entry.id)).not.toContain(id);
  });

  it("never exceeds the hard cap", () => {
    for (const seed of [1, 7, 42, 1000]) {
      expect(hardCount(drawDive(pool, seed, 2))).toBeLessThanOrEqual(2);
    }
  });
});

describe("hardCountForStage", () => {
  it("is deterministic per run and stage", () => {
    expect(hardCountForStage(42, 3)).toBe(hardCountForStage(42, 3));
  });

  it("produces both outcomes across stages", () => {
    const outcomes = new Set(
      Array.from({ length: 40 }, (_, index) => hardCountForStage(42, index + 1)),
    );
    expect(outcomes.has(0)).toBe(true);
    expect(outcomes.has(1)).toBe(true);
  });
});
