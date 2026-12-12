import { describe, expect, it } from "vitest";

import { difficultyOf } from "@/lib/difficulty";

describe("difficultyOf", () => {
  it("treats awards and specific institutions as hard", () => {
    expect(difficultyOf("award", 40)).toBe("hard");
    expect(difficultyOf("institution", 34)).toBe("hard");
  });

  it("treats a large institution pool as medium", () => {
    expect(difficultyOf("institution", 60)).toBe("medium");
  });

  it("scales nationality by pool size", () => {
    expect(difficultyOf("nationality", 216)).toBe("easy");
    expect(difficultyOf("nationality", 36)).toBe("medium");
    expect(difficultyOf("nationality", 20)).toBe("hard");
  });

  it("keeps birth-century prompts generic", () => {
    expect(difficultyOf("century", 257)).toBe("easy");
  });

  it("marks proponent prompts hard", () => {
    expect(difficultyOf("proponents", 7)).toBe("hard");
  });

  it("separates the concept families", () => {
    expect(difficultyOf("concept", 48, "concept:all")).toBe("easy");
    expect(difficultyOf("concept", 8, "concept:school:psychoanalysis")).toBe(
      "medium",
    );
    expect(difficultyOf("local", 12, "local:concepts")).toBe("easy");
    expect(difficultyOf("local", 4, "local:proponents")).toBe("medium");
  });
});
