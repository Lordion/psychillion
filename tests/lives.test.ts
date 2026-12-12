import { describe, expect, it } from "vitest";

import { isMiss, livesAfter } from "@/lib/lives";
import type { QuestionResult } from "@/types/game";

function result(patch: Partial<QuestionResult> = {}): QuestionResult {
  return {
    promptId: "p",
    answerId: null,
    typed: "",
    points: 0,
    tier: null,
    timedOut: false,
    msLeft: 0,
    ...patch,
  };
}

describe("isMiss", () => {
  it("counts timeouts and skips, not wrong guesses", () => {
    expect(isMiss(result({ timedOut: true }))).toBe(true);
    expect(isMiss(result({ skipped: true }))).toBe(true);
    expect(isMiss(result())).toBe(false);
    expect(isMiss(result({ points: 10, tier: 0 }))).toBe(false);
  });
});

describe("livesAfter", () => {
  it("never spends a bubble in the daily", () => {
    expect(livesAfter(3, result({ timedOut: true }), "daily")).toBe(3);
    expect(livesAfter(3, result({ skipped: true }), "daily")).toBe(3);
    expect(livesAfter(3, result(), "daily")).toBe(3);
  });

  it("spends one bubble per miss in endless", () => {
    expect(livesAfter(3, result({ timedOut: true }), "endless")).toBe(2);
    expect(livesAfter(3, result({ skipped: true }), "endless")).toBe(2);
    expect(livesAfter(2, result({ points: 60, tier: 3 }), "endless")).toBe(2);
  });

  it("never goes below zero", () => {
    expect(livesAfter(0, result({ timedOut: true }), "endless")).toBe(0);
  });
});
