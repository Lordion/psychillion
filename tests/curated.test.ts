import { describe, expect, it } from "vitest";

import { explicitPrompt, pageviewPrompt } from "../scripts/lib/curated";
import { pointsOfRank, tierOfRank } from "@/lib/tiers";
import type { Answer } from "@/types/game";

function answer(id: number, views: number): Answer {
  return {
    id,
    qid: `Q${id}`,
    name: `Person ${id}`,
    normalizedName: `person${id}`,
    aliases: [],
    normalizedAliases: [],
    surname: `person${id}`,
    enwikiTitle: `Person_${id}`,
    views12m: views,
    sitelinks: 0,
    kind: "person",
    note: "",
    origin: "global",
  };
}

describe("explicitPrompt", () => {
  it("orders curated answers from most known to rarest", () => {
    const prompt = explicitPrompt("local:test", "Name a concept", "local", [
      { id: 1, points: 100 },
      { id: 2, points: 10 },
      { id: 3, points: 60 },
    ]);

    expect(prompt.answerIds).toEqual([2, 3, 1]);
    expect(prompt.points).toEqual([10, 60, 100]);
  });

  it("keeps rank, points and tier badge in agreement", () => {
    const prompt = explicitPrompt("local:test", "Name a concept", "local", [
      { id: 1, points: 100 },
      { id: 2, points: 10 },
      { id: 3, points: 60 },
    ]);

    for (let rank = 0; rank < prompt.points.length; rank += 1) {
      expect(pointsOfRank(rank, prompt.tierCounts)).toBe(prompt.points[rank]);
    }

    expect(tierOfRank(0, prompt.tierCounts)).toBe(0);
    expect(tierOfRank(2, prompt.tierCounts)).toBe(5);
  });
});

describe("pageviewPrompt", () => {
  it("gives the most-viewed answer ten points", () => {
    const byId = new Map<number, Answer>([
      [1, answer(1, 100)],
      [2, answer(2, 900)],
      [3, answer(3, 50)],
      [4, answer(4, 400)],
      [5, answer(5, 10)],
      [6, answer(6, 200)],
    ]);

    const prompt = pageviewPrompt("concept:test", "Name a concept", "concept", [1, 2, 3, 4, 5, 6], byId);

    expect(prompt.answerIds[0]).toBe(2);
    expect(prompt.points[0]).toBe(10);
    expect(prompt.points[prompt.points.length - 1]).toBe(100);
    expect(prompt.tierCounts.every((count) => count > 0)).toBe(true);
  });
});
