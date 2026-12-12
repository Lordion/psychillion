import { describe, expect, it } from "vitest";

import { buildShareText, formatDepth } from "@/lib/share";

describe("formatDepth", () => {
  it("rounds and groups metres", () => {
    expect(formatDepth(4320)).toBe("4,320 m");
    expect(formatDepth(0)).toBe("0 m");
    expect(formatDepth(699.6)).toBe("700 m");
  });
});

describe("buildShareText", () => {
  it("renders a daily card without spoilers", () => {
    expect(
      buildShareText({
        mode: "daily",
        label: "#123",
        depth: 4320,
        glyphs: ["🫧", "🐠", "🟥", "🦑", "⬛", "🐋", "🐟"],
        url: "https://psychillion.app",
      }),
    ).toBe(
      "Psychillion #123 · 4,320 m\n🫧🐠🟥🦑⬛🐋🐟\nhttps://psychillion.app",
    );
  });

  it("renders an endless card with the stage", () => {
    expect(
      buildShareText({
        mode: "endless",
        label: "Stage 4",
        depth: 12480,
        glyphs: ["🦈", "⬛", "🐋", "🫧", "🐟", "🦑", "🐠"],
        url: "https://psychillion.app",
      }),
    ).toBe(
      "Psychillion Endless · Stage 4 · 12,480 m\n🦈⬛🐋🫧🐟🦑🐠\nhttps://psychillion.app",
    );
  });

  it("never includes an answer name", () => {
    const text = buildShareText({
      mode: "daily",
      label: "#1",
      depth: 700,
      glyphs: ["🫧", "🫧", "🫧", "🫧", "🫧", "🫧", "🫧"],
      url: "https://psychillion.app",
    });
    expect(text).not.toMatch(/freud|jung/i);
  });
});
