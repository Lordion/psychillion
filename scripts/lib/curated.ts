import { readFile } from "node:fs/promises";
import path from "node:path";

import { fold } from "@/lib/normalize";
import { difficultyOf } from "@/lib/difficulty";
import { allocateTiers, pointsForPool } from "@/lib/scoring";
import { TIER_POINTS } from "@/lib/tiers";
import type { Answer, Prompt, PromptFamily, TierCounts } from "@/types/game";

import { fetchPageviews, type JsonCache } from "./wikimedia";

interface ConceptEntry {
  label: string;
  wikipedia: string;
  school: string;
  note: string;
  aliases: string[];
  proponents: string[];
}

interface LocalEntry {
  name: string;
  aliases: string[];
  note: string;
  points: number;
}

interface LocalPrompt {
  id: string;
  text: string;
  kind: "people" | "concepts";
  refs: string[];
}

interface LocalFile {
  people: LocalEntry[];
  concepts: LocalEntry[];
  prompts: LocalPrompt[];
}

const POINT_TIER = new Map<number, number>(
  TIER_POINTS.map((points, tier) => [points, tier]),
);

function slug(value: string): string {
  return fold(value);
}

function surnameOf(name: string): string {
  const parts = name.split(" ").filter(Boolean);
  return parts[parts.length - 1] ?? name;
}

function qidTie(qid: string): number {
  const value = Number(qid.slice(1));
  return Number.isFinite(value) ? value : 0;
}

export function pageviewPrompt(
  id: string,
  text: string,
  family: PromptFamily,
  ids: readonly number[],
  byId: ReadonlyMap<number, Answer>,
): Prompt {
  const sorted = [...ids].sort((left, right) => {
    const a = byId.get(left);
    const b = byId.get(right);
    if (a === undefined || b === undefined) return 0;
    return (
      b.views12m - a.views12m ||
      b.sitelinks - a.sitelinks ||
      qidTie(a.qid) - qidTie(b.qid)
    );
  });

  return {
    id,
    text,
    family,
    difficulty: difficultyOf(family, id),
    answerIds: sorted,
    points: pointsForPool(sorted.length),
    tierCounts: allocateTiers(sorted.length),
  };
}

export function explicitPrompt(
  id: string,
  text: string,
  family: PromptFamily,
  entries: readonly { id: number; points: number }[],
): Prompt {
  const sorted = [...entries].sort(
    (a, b) => a.points - b.points || a.id - b.id,
  );
  const points = sorted.map((entry) => entry.points);
  const tierCounts: TierCounts = [0, 0, 0, 0, 0, 0];

  for (const value of points) {
    const tier = POINT_TIER.get(value);
    if (tier !== undefined) tierCounts[tier] = (tierCounts[tier] ?? 0) + 1;
  }

  return {
    id,
    text,
    family,
    difficulty: difficultyOf(family, id),
    answerIds: sorted.map((entry) => entry.id),
    points,
    tierCounts,
  };
}

export interface CuratedResult {
  answers: Answer[];
  prompts: Prompt[];
  counts: {
    concepts: number;
    conceptPrompts: number;
    contributionPrompts: number;
    proponentPrompts: number;
    localAnswers: number;
    localPrompts: number;
    droppedConcepts: number;
    unmatchedProponents: number;
  };
}

/**
 * Hand-authored content that the generated pipeline cannot produce:
 * - concepts as answers, with pageviews from their own Wikipedia articles;
 * - "who developed or extended X" prompts built from curated proponents;
 * - the Filipino psychology layer, whose points are curated because pageviews
 *   are not a meaningful rarity signal for it.
 */
export async function buildCuratedLayer(input: {
  answers: readonly Answer[];
  cache: JsonCache;
  start: string;
  end: string;
}): Promise<CuratedResult> {
  const { answers, cache, start, end } = input;

  const concepts = JSON.parse(
    await readFile(path.join(process.cwd(), "scripts/data/concepts.json"), "utf8"),
  ) as ConceptEntry[];
  const local = JSON.parse(
    await readFile(path.join(process.cwd(), "scripts/data/local.json"), "utf8"),
  ) as LocalFile;

  const byId = new Map<number, Answer>();
  for (const answer of answers) byId.set(answer.id, answer);

  const peopleIndex = new Map<string, number>();
  for (const answer of answers) {
    if (answer.kind === "person") peopleIndex.set(fold(answer.name), answer.id);
  }

  let nextId = answers.length;
  const extra: Answer[] = [];
  const prompts: Prompt[] = [];

  // --- concepts as answers ------------------------------------------------
  const conceptIds = new Map<string, number>();
  let droppedConcepts = 0;

  for (const concept of concepts) {
    const pageviews = await fetchPageviews(concept.wikipedia, start, end, cache);
    if (pageviews === null || pageviews.months < 6 || pageviews.views <= 0) {
      droppedConcepts += 1;
      continue;
    }

    const id = nextId;
    nextId += 1;
    const answer: Answer = {
      id,
      qid: `concept:${slug(concept.label)}`,
      name: concept.label,
      normalizedName: fold(concept.label),
      aliases: concept.aliases,
      normalizedAliases: concept.aliases.map(fold),
      surname: "",
      enwikiTitle: concept.wikipedia,
      views12m: pageviews.views,
      sitelinks: 0,
      kind: "concept",
      note: concept.note,
      origin: "global",
    };
    extra.push(answer);
    byId.set(id, answer);
    conceptIds.set(concept.label, id);
  }

  let conceptPrompts = 0;

  const allConcepts = [...conceptIds.values()];
  if (allConcepts.length >= 12) {
    prompts.push(
      pageviewPrompt(
        "concept:all",
        "Name a well-known psychology concept",
        "concept",
        allConcepts,
        byId,
      ),
    );
    conceptPrompts += 1;
  }

  const bySchool = new Map<string, number[]>();
  for (const concept of concepts) {
    const id = conceptIds.get(concept.label);
    if (id === undefined) continue;
    const list = bySchool.get(concept.school);
    if (list === undefined) bySchool.set(concept.school, [id]);
    else list.push(id);
  }

  for (const [school, ids] of bySchool) {
    if (ids.length < 5) continue;
    prompts.push(
      pageviewPrompt(
        `concept:school:${slug(school)}`,
        `Name a concept from ${school.toLowerCase()}`,
        "concept",
        ids,
        byId,
      ),
    );
    conceptPrompts += 1;
  }

  // --- proponents: originators and extender(s) ----------------------------
  let proponentPrompts = 0;
  let unmatchedProponents = 0;

  for (const concept of concepts) {
    if (!conceptIds.has(concept.label)) continue;
    const ids: number[] = [];

    for (const name of concept.proponents) {
      const id = peopleIndex.get(fold(name));
      if (id === undefined) {
        unmatchedProponents += 1;
        continue;
      }
      if (!ids.includes(id)) ids.push(id);
    }

    // A proponent set is naturally small; three canonical names is enough to
    // ask "who developed or extended this?" without padding.
    if (ids.length < 3) continue;
    prompts.push(
      pageviewPrompt(
        `proponents:${slug(concept.label)}`,
        `Name a psychologist who developed or extended ${concept.label}`,
        "proponents",
        ids,
        byId,
      ),
    );
    proponentPrompts += 1;
  }

  // --- person -> contributions --------------------------------------------
  // Invert the concept graph: a person's contribution prompt accepts any
  // concept they developed or extended. This is the easy, educational band.
  const personConcepts = new Map<number, number[]>();

  for (const concept of concepts) {
    const conceptId = conceptIds.get(concept.label);
    if (conceptId === undefined) continue;
    for (const name of concept.proponents) {
      const personId = peopleIndex.get(fold(name));
      if (personId === undefined) continue;
      const list = personConcepts.get(personId);
      if (list === undefined) personConcepts.set(personId, [conceptId]);
      else if (!list.includes(conceptId)) list.push(conceptId);
    }
  }

  let contributionPrompts = 0;
  for (const [personId, ids] of personConcepts) {
    if (ids.length < 2) continue;
    const person = byId.get(personId);
    if (person === undefined) continue;
    prompts.push(
      pageviewPrompt(
        `contribution:${slug(person.name)}`,
        `Name a contribution of ${person.name} to psychology`,
        "contribution",
        ids,
        byId,
      ),
    );
    contributionPrompts += 1;
  }

  // --- Filipino psychology layer ------------------------------------------
  const localIds = new Map<string, number>();
  const localPoints = new Map<string, number>();

  function addLocal(entry: LocalEntry, kind: "person" | "concept"): void {
    const id = nextId;
    nextId += 1;
    const answer: Answer = {
      id,
      qid: `local:${slug(entry.name)}`,
      name: entry.name,
      normalizedName: fold(entry.name),
      aliases: entry.aliases,
      normalizedAliases: entry.aliases.map(fold),
      surname: kind === "person" ? surnameOf(entry.name) : "",
      enwikiTitle: `local:${slug(entry.name)}`,
      views12m: 0,
      sitelinks: 0,
      kind,
      note: entry.note,
      origin: "PH",
    };
    extra.push(answer);
    byId.set(id, answer);
    localIds.set(entry.name, id);
    localPoints.set(entry.name, entry.points);
  }

  for (const person of local.people) addLocal(person, "person");
  for (const concept of local.concepts) addLocal(concept, "concept");

  let localPrompts = 0;
  for (const prompt of local.prompts) {
    const entries: { id: number; points: number }[] = [];
    for (const ref of prompt.refs) {
      const id = localIds.get(ref);
      const points = localPoints.get(ref);
      if (id !== undefined && points !== undefined) entries.push({ id, points });
    }
    if (entries.length < 4) continue;
    prompts.push(explicitPrompt(prompt.id, prompt.text, "local", entries));
    localPrompts += 1;
  }

  return {
    answers: extra,
    prompts,
    counts: {
      concepts: conceptIds.size,
      conceptPrompts,
      contributionPrompts,
      proponentPrompts,
      localAnswers: localIds.size,
      localPrompts,
      droppedConcepts,
      unmatchedProponents,
    },
  };
}
