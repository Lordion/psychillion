import { describe, expect, it } from "vitest";

import { ceilingFor } from "@/lib/timer";
import { cycleDeck, fnv1a32, mulberry32, pickPrompts, shuffle } from "@/lib/seed";

describe("ceilingFor", () => {
  it("gives the first dive 25 seconds", () => {
    for (let q = 1; q <= 7; q += 1) expect(ceilingFor(q)).toBe(25);
  });

  it("drops one second every five questions after the seventh", () => {
    expect(ceilingFor(8)).toBe(24);
    expect(ceilingFor(12)).toBe(24);
    expect(ceilingFor(13)).toBe(23);
    expect(ceilingFor(17)).toBe(23);
    expect(ceilingFor(18)).toBe(22);
  });

  it("floors at ten seconds", () => {
    expect(ceilingFor(82)).toBe(10);
    expect(ceilingFor(500)).toBe(10);
  });
});

describe("fnv1a32", () => {
  it("is stable and unsigned", () => {
    expect(fnv1a32("2026-12-12:1")).toBe(fnv1a32("2026-12-12:1"));
    expect(fnv1a32("2026-12-12:1")).toBeLessThan(2 ** 32);
    expect(fnv1a32("2026-12-12:1")).not.toBe(fnv1a32("2026-12-13:1"));
  });
});

describe("mulberry32", () => {
  it("is deterministic and stays in [0, 1)", () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    for (let i = 0; i < 100; i += 1) {
      const value = a();
      expect(value).toBe(b());
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });
});

describe("shuffle", () => {
  it("permutes without losing items", () => {
    const input = Array.from({ length: 50 }, (_, index) => index);
    const output = shuffle(input, mulberry32(7));
    expect([...output].sort((x, y) => x - y)).toEqual(input);
    expect(output).not.toEqual(input);
  });

  it("is reproducible for a seed", () => {
    const input = Array.from({ length: 50 }, (_, index) => index);
    expect(shuffle(input, mulberry32(7))).toEqual(shuffle(input, mulberry32(7)));
  });
});

describe("deck drawing", () => {
  const ids = Array.from({ length: 20 }, (_, index) => `p${index}`);

  it("picks seven distinct prompts", () => {
    const deck = cycleDeck(ids, 1234, 0);
    const picked = pickPrompts(deck, 0, 7);
    expect(picked).toHaveLength(7);
    expect(new Set(picked).size).toBe(7);
  });

  it("wraps into the next cycle without duplicates", () => {
    const deck = cycleDeck(ids, 1234, 0);
    const picked = pickPrompts(deck, 18, 7);
    expect(picked).toHaveLength(7);
    expect(new Set(picked).size).toBe(7);
  });
});
