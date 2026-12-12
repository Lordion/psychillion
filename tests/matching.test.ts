import { describe, expect, it } from "vitest";

import {
  buildGlobalIndex,
  createMatcher,
  editDistance,
  fold,
} from "@/lib/matching";
import type { Answer, AnswerId, Prompt } from "@/types/game";

function answer(id: AnswerId, name: string, aliases: string[] = []): Answer {
  const parts = name.split(/\s+/).filter(Boolean);
  const surname = parts[parts.length - 1] ?? "";
  return {
    id,
    qid: `Q${id}`,
    name,
    normalizedName: fold(name),
    aliases,
    normalizedAliases: aliases.map(fold),
    surname,
    enwikiTitle: name.replace(/\s+/g, "_"),
    views12m: 1_000_000 - id * 1_000,
    sitelinks: 100 - id,
    kind: "person",
    note: "",
    origin: "global",
  };
}

function promptOf(ids: AnswerId[]): Prompt {
  return {
    id: `prompt-${ids.join("-")}`,
    text: "Name a psychologist",
    family: "field",
    answerIds: ids,
    points: ids.map(() => 10),
    tierCounts: [1, 1, 1, 1, 1, 1],
    difficulty: "easy",
  };
}

const freud = answer(1, "Sigmund Freud");
const jung = answer(2, "Carl Jung", ["C. G. Jung", "Carl Gustav Jung"]);
const adler = answer(3, "Alfred Adler");
const pavlov = answer(4, "Ivan Pavlov");
const skinner = answer(5, "B. F. Skinner");
const maslow = answer(6, "Abraham Maslow");

const all = [freud, jung, adler, pavlov, skinner, maslow];
const byId = new Map(all.map((entry) => [entry.id, entry] as const));
const globalIndex = buildGlobalIndex(all);

function matcherFor(ids: AnswerId[]) {
  return createMatcher(promptOf(ids), byId, globalIndex);
}

describe("fold", () => {
  it("strips diacritics and punctuation", () => {
    expect(fold("Pávlov")).toBe("pavlov");
    expect(fold("Søren Kierkegaard")).toBe("sorenkierkegaard");
    expect(fold("C. G. Jung")).toBe("cgjung");
    expect(fold("de Beauvoir")).toBe("debeauvoir");
  });
});

describe("editDistance", () => {
  it("treats an adjacent transposition as one edit", () => {
    expect(editDistance("frued", "freud", 2)).toBe(1);
  });

  it("counts a suffix as multiple edits", () => {
    expect(editDistance("jungian", "jung", 4)).toBe(3);
  });

  it("stops once the budget is exceeded", () => {
    expect(editDistance("abcdef", "zzzzzz", 1)).toBe(2);
  });
});

describe("createMatcher", () => {
  const matcher = matcherFor([1, 2, 3, 4, 5, 6]);

  it("accepts a canonical name", () => {
    expect(matcher.match("Sigmund Freud")).toMatchObject({
      kind: "hit",
      id: 1,
      via: "name",
    });
  });

  it("accepts a unique surname", () => {
    expect(matcher.match("freud")).toMatchObject({
      kind: "hit",
      id: 1,
      via: "surname",
    });
  });

  it("accepts an alias", () => {
    expect(matcher.match("C. G. Jung")).toMatchObject({
      kind: "hit",
      id: 2,
      via: "alias",
    });
  });

  it("accepts a diacritic-folded surname", () => {
    expect(matcher.match("Pávlov")).toMatchObject({
      kind: "hit",
      id: 4,
      via: "surname",
    });
  });

  it("accepts one transposed letter", () => {
    expect(matcher.match("Frued")).toMatchObject({
      kind: "hit",
      id: 1,
      via: "fuzzy",
    });
  });

  it("rejects a different four-letter word", () => {
    expect(matcher.match("Lung")).toEqual({ kind: "unknown" });
  });

  it("rejects a derivation suffix", () => {
    expect(matcher.match("Jungian")).toEqual({ kind: "unknown" });
  });

  it("rejects a first name alone", () => {
    expect(matcher.match("Sigmund")).toEqual({ kind: "unknown" });
  });

  it("reports an ambiguous surname instead of guessing", () => {
    const otherJung = answer(9, "Carl Gustav Jung");
    const pool = [...all, otherJung];
    const localById = new Map(pool.map((entry) => [entry.id, entry] as const));
    const matcher = createMatcher(
      promptOf([1, 2, 3, 4, 5, 6, 9]),
      localById,
      buildGlobalIndex(pool),
    );
    expect(matcher.match("Jung")).toEqual({
      kind: "ambiguous",
      ids: [2, 9],
    });
  });

  it("reports a real psychologist who is not valid for this prompt", () => {
    const matcher = matcherFor([2, 3, 4, 5, 6]);
    expect(matcher.match("Sigmund Freud")).toMatchObject({
      kind: "wrong-prompt",
      id: 1,
    });
  });

  it("reports an unknown name", () => {
    expect(matcher.match("Zzzyzx")).toEqual({ kind: "unknown" });
  });

  it("ignores one-character input", () => {
    expect(matcher.match("F")).toEqual({ kind: "unknown" });
  });
});
