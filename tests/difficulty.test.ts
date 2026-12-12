import { describe, expect, it } from "vitest";

import { difficultyOf } from "@/lib/difficulty";

describe("difficultyOf", () => {
  it("treats awards, universities and proponents as hard", () => {
    expect(difficultyOf("award")).toBe("hard");
    expect(difficultyOf("institution")).toBe("hard");
    expect(difficultyOf("proponents")).toBe("hard");
  });

  it("treats schools, fields and concept families as medium", () => {
    expect(difficultyOf("field")).toBe("medium");
    expect(difficultyOf("concept", "concept:school:psychoanalysis")).toBe("medium");
  });

  it("treats nationality, century and the broad concept prompt as easy", () => {
    expect(difficultyOf("nationality")).toBe("easy");
    expect(difficultyOf("century")).toBe("easy");
    expect(difficultyOf("concept", "concept:all")).toBe("easy");
  });

  it("separates the Filipino layer", () => {
    expect(difficultyOf("local", "local:concepts")).toBe("easy");
    expect(difficultyOf("local", "local:proponents")).toBe("medium");
  });
});
