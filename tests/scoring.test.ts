import { describe, expect, it } from "vitest";

import {
  allocateTiers,
  largestRemainder,
  pointsForPool,
} from "@/lib/scoring";
import { pointsOfRank, tierOfRank } from "@/lib/tiers";

function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

describe("largestRemainder", () => {
  it("allocates the documented 12-answer example", () => {
    expect(largestRemainder(12, [0.15, 0.15, 0.25, 0.25, 0.12, 0.08])).toEqual([
      2, 2, 3, 3, 1, 1,
    ]);
  });

  it("always sums to the pool size", () => {
    for (const size of [6, 12, 13, 41, 97, 250, 1000]) {
      expect(sum(allocateTiers(size))).toBe(size);
    }
  });

  it("keeps every tier non-empty from six answers up", () => {
    for (const size of [6, 7, 12, 13, 41, 97, 250]) {
      for (const count of allocateTiers(size)) {
        expect(count).toBeGreaterThan(0);
      }
    }
  });

  it("is deterministic", () => {
    expect(allocateTiers(97)).toEqual(allocateTiers(97));
  });
});

describe("pointsForPool", () => {
  it("maps the 12-answer pool to the documented tiers", () => {
    expect(pointsForPool(12)).toEqual([
      10, 10, 15, 15, 30, 30, 30, 60, 60, 60, 85, 100,
    ]);
  });

  it("gives the least-viewed answer 100 points", () => {
    for (const size of [12, 13, 41, 250]) {
      const points = pointsForPool(size);
      expect(points[0]).toBe(10);
      expect(points[points.length - 1]).toBe(100);
    }
  });
});

describe("tier lookups", () => {
  it("maps ranks to tiers and points consistently", () => {
    const counts = allocateTiers(12);
    expect(tierOfRank(0, counts)).toBe(0);
    expect(tierOfRank(1, counts)).toBe(0);
    expect(tierOfRank(2, counts)).toBe(1);
    expect(tierOfRank(11, counts)).toBe(5);
    expect(pointsOfRank(0, counts)).toBe(10);
    expect(pointsOfRank(11, counts)).toBe(100);
  });
});
