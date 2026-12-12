import Fuse from "fuse.js";

import { editBudget, editDistance, fold } from "@/lib/normalize";
import type { Answer, AnswerId, Match, Prompt } from "@/types/game";

export { editBudget, editDistance, fold } from "@/lib/normalize";

const FUSE_LIMIT = 12;

export function buildGlobalIndex(
  answers: readonly Answer[],
): Map<string, AnswerId> {
  const index = new Map<string, AnswerId>();
  for (const answer of answers) {
    for (const key of [answer.normalizedName, ...answer.normalizedAliases]) {
      if (key.length > 0 && !index.has(key)) index.set(key, answer.id);
    }
  }
  return index;
}

export interface Matcher {
  match(raw: string): Match;
}

export function createMatcher(
  prompt: Prompt,
  answerById: ReadonlyMap<AnswerId, Answer>,
  globalIndex: ReadonlyMap<string, AnswerId>,
): Matcher {
  const pool: Answer[] = [];
  for (const id of prompt.answerIds) {
    const answer = answerById.get(id);
    if (answer !== undefined) pool.push(answer);
  }

  const fuse = new Fuse(pool, {
    keys: ["normalizedName", "normalizedAliases"],
    threshold: 0.4,
    ignoreLocation: true,
    minMatchCharLength: 4,
    includeScore: true,
  });

  function exactHits(needle: string): Answer[] {
    return pool.filter(
      (answer) =>
        answer.normalizedName === needle ||
        answer.normalizedAliases.includes(needle),
    );
  }

  function match(raw: string): Match {
    const needle = fold(raw);
    if (needle.length < 2) return { kind: "unknown" };

    const exact = exactHits(needle);
    if (exact.length === 1) {
      const hit = exact[0] as Answer;
      return {
        kind: "hit",
        id: hit.id,
        via: hit.normalizedName === needle ? "name" : "alias",
      };
    }
    if (exact.length > 1) {
      return { kind: "ambiguous", ids: exact.map((answer) => answer.id) };
    }

    if (needle.length >= 3) {
      const bySurname = pool.filter(
        (answer) => fold(answer.surname) === needle,
      );
      if (bySurname.length === 1) {
        const hit = bySurname[0] as Answer;
        return { kind: "hit", id: hit.id, via: "surname" };
      }
      if (bySurname.length > 1) {
        return {
          kind: "ambiguous",
          ids: bySurname.map((answer) => answer.id),
        };
      }
    }

    if (needle.length >= 4) {
      const budget = editBudget(needle.length);
      const scored: { id: AnswerId; distance: number }[] = [];

      for (const result of fuse.search(needle, { limit: FUSE_LIMIT })) {
        const answer = result.item;
        const tokens = [
          answer.normalizedName,
          ...answer.normalizedAliases,
          fold(answer.surname),
        ];
        let best = budget + 1;
        for (const token of tokens) {
          if (token.length === 0) continue;
          if (token[0] !== needle[0]) continue;
          if (token.length < needle.length * 0.6) continue;
          const distance = editDistance(needle, token, budget);
          if (distance < best) best = distance;
        }
        if (best <= budget) scored.push({ id: answer.id, distance: best });
      }

      if (scored.length > 0) {
        scored.sort((a, b) => a.distance - b.distance);
        const best = scored[0] as { id: AnswerId; distance: number };
        const tied = scored.filter((entry) => entry.distance === best.distance);
        if (tied.length > 1) {
          return { kind: "ambiguous", ids: tied.map((entry) => entry.id) };
        }
        return { kind: "hit", id: best.id, via: "fuzzy", score: best.distance };
      }
    }

    const elsewhere = globalIndex.get(needle);
    if (elsewhere !== undefined) {
      return { kind: "wrong-prompt", id: elsewhere };
    }

    return { kind: "unknown" };
  }

  return { match };
}
