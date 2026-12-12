import demonymData from "../data/demonyms.json";
import { fold } from "@/lib/normalize";
import { difficultyOf } from "@/lib/difficulty";
import { allocateTiers, pointsForPool } from "@/lib/scoring";
import type { Answer, Prompt, PromptFamily } from "@/types/game";

const DEMONYMS = demonymData as Record<string, string>;

export type FacetKind =
  | "nationality"
  | "studied"
  | "worked"
  | "field"
  | "award"
  | "century";

const PREFIX: Record<FacetKind, string> = {
  nationality: "nat",
  studied: "stud",
  worked: "work",
  field: "field",
  award: "award",
  century: "cent",
};

const FAMILY_OF: Record<FacetKind, PromptFamily> = {
  nationality: "nationality",
  studied: "institution",
  worked: "institution",
  field: "field",
  award: "award",
  century: "century",
};

/** Lower is better when two prompts describe the same answer set. */
const PRIORITY: Record<FacetKind, number> = {
  nationality: 0,
  field: 1,
  studied: 2,
  worked: 3,
  award: 4,
  century: 5,
};

const GENERIC_FACETS = new Set([
  "Q9418", // psychology
  "Q212980", // psychologist
  "Q211346", // psychiatry — every psychiatrist prompt would be a freebie
]);

export interface CandidateFacets {
  nationality: string[];
  studied: string[];
  worked: string[];
  field: string[];
  award: string[];
}

export interface Candidate {
  qid: string;
  name: string;
  description: string;
  enwikiTitle: string;
  aliases: string[];
  views12m: number;
  sitelinks: number;
  birthYear: number | null;
  facets: CandidateFacets;
}

export function cleanTitle(title: string): string {
  return title
    .replace(/_/g, " ")
    .replace(/\s*\([^)]*\)\s*$/, "")
    .replace(/\s+/g, " ")
    .trim();
}

function surnameOf(name: string): string {
  const parts = name.split(" ").filter(Boolean);
  return parts[parts.length - 1] ?? name;
}

function initialsVariants(name: string): string[] {
  const parts = name.split(" ").filter(Boolean);
  if (parts.length < 2 || parts.length > 4) return [];
  const last = parts[parts.length - 1] ?? "";
  const initials: string[] = [];
  for (const part of parts.slice(0, -1)) {
    const first = part[0];
    if (first !== undefined) initials.push(first.toUpperCase());
  }
  if (initials.length === 0) return [];
  return [`${initials.join(". ")}. ${last}`, `${initials.join(" ")} ${last}`];
}

export function makeAliases(name: string, altLabels: readonly string[]): string[] {
  const nameKey = fold(name);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of [...altLabels, ...initialsVariants(name)]) {
    const alias = raw.trim();
    if (alias.length < 2 || alias.length > 80) continue;
    if (/^Q\d+$/.test(alias)) continue;
    if (/https?:/i.test(alias)) continue;
    const key = fold(alias);
    if (key.length === 0 || key === nameKey || seen.has(key)) continue;
    seen.add(key);
    out.push(alias);
    if (out.length >= 12) break;
  }
  return out;
}

export function buildAnswers(candidates: readonly Candidate[]): Answer[] {
  return candidates.map((candidate, id) => ({
    id,
    qid: candidate.qid,
    name: candidate.name,
    normalizedName: fold(candidate.name),
    aliases: candidate.aliases,
    normalizedAliases: candidate.aliases.map(fold),
    surname: surnameOf(candidate.name),
    enwikiTitle: candidate.enwikiTitle,
    views12m: candidate.views12m,
    sitelinks: candidate.sitelinks,
    kind: "person" as const,
    note: candidate.description,
    origin: candidate.facets.nationality.includes("Q928")
      ? ("PH" as const)
      : ("global" as const),
  }));
}

function ordinal(century: number): string {
  const mod100 = century % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${century}th`;
  switch (century % 10) {
    case 1:
      return `${century}st`;
    case 2:
      return `${century}nd`;
    case 3:
      return `${century}rd`;
    default:
      return `${century}th`;
  }
}

function centuryOf(year: number): number | null {
  if (year < 1600 || year > 2100) return null;
  return Math.floor(year / 100) + 1;
}

function nationalityText(label: string): string {
  const demonym = DEMONYMS[label];
  if (demonym === undefined) return `Name a psychologist from ${label}`;
  const article = /^[aeiou]/i.test(demonym) ? "an" : "a";
  return `Name ${article} ${demonym} psychologist`;
}

function textFor(kind: FacetKind, label: string): string {
  switch (kind) {
    case "nationality":
      return nationalityText(label);
    case "studied":
      return `Name a psychologist who studied at ${label}`;
    case "worked":
      return `Name a psychologist who worked at ${label}`;
    case "field":
      return `Name a psychologist associated with ${label}`;
    case "award":
      return `Name a psychologist who received the ${label}`;
    case "century":
      return `Name a psychologist born in the ${label} century`;
  }
}

interface Draft {
  kind: FacetKind;
  value: string;
  text: string;
  ids: number[];
}

export interface PromptOptions {
  maxPrompts: number;
  caps: Partial<Record<FacetKind, number>>;
}

const DEFAULT_CAPS: Record<FacetKind, number> = {
  nationality: 80,
  studied: 60,
  worked: 60,
  field: 60,
  award: 20,
  century: 30,
};

export function buildPrompts(
  candidates: readonly Candidate[],
  labels: ReadonlyMap<string, string>,
  options: PromptOptions,
): Prompt[] {
  const groups = new Map<string, { kind: FacetKind; value: string; ids: Set<number> }>();

  function add(kind: FacetKind, value: string, answerId: number): void {
    const key = `${kind}:${value}`;
    let group = groups.get(key);
    if (group === undefined) {
      group = { kind, value, ids: new Set<number>() };
      groups.set(key, group);
    }
    group.ids.add(answerId);
  }

  for (let id = 0; id < candidates.length; id += 1) {
    const candidate = candidates[id];
    if (candidate === undefined) continue;

    for (const kind of ["nationality", "studied", "worked", "field", "award"] as const) {
      for (const facetQid of candidate.facets[kind]) {
        if (kind === "field" && GENERIC_FACETS.has(facetQid)) continue;
        if (!labels.has(facetQid)) continue;
        add(kind, facetQid, id);
      }
    }

    if (candidate.birthYear !== null) {
      const century = centuryOf(candidate.birthYear);
      if (century !== null) add("century", String(century), id);
    }
  }

  const drafts: Draft[] = [];
  for (const group of groups.values()) {
    if (group.ids.size < 12) continue;
    const label =
      group.kind === "century"
        ? ordinal(Number(group.value))
        : labels.get(group.value);
    if (label === undefined) continue;
    drafts.push({
      kind: group.kind,
      value: group.value,
      text: textFor(group.kind, label),
      ids: [...group.ids],
    });
  }

  // Same puzzle, different facet: keep the most legible family.
  const byAnswerSet = new Map<string, Draft>();
  for (const draft of drafts) {
    const key = [...draft.ids].sort((a, b) => a - b).join(",");
    const existing = byAnswerSet.get(key);
    if (existing === undefined) {
      byAnswerSet.set(key, draft);
      continue;
    }
    if (
      PRIORITY[draft.kind] < PRIORITY[existing.kind] ||
      (PRIORITY[draft.kind] === PRIORITY[existing.kind] &&
        draft.text.length < existing.text.length)
    ) {
      byAnswerSet.set(key, draft);
    }
  }

  // Same wording from two QIDs: keep the larger pool.
  const byText = new Map<string, Draft>();
  for (const draft of byAnswerSet.values()) {
    const existing = byText.get(draft.text);
    if (existing === undefined || draft.ids.length > existing.ids.length) {
      byText.set(draft.text, draft);
    }
  }

  const ranked = [...byText.values()].sort(
    (a, b) => b.ids.length - a.ids.length || a.text.localeCompare(b.text),
  );

  const caps = { ...DEFAULT_CAPS, ...options.caps };
  const perFamily: Record<string, number> = {};
  const chosen: Draft[] = [];

  for (const draft of ranked) {
    if (chosen.length >= options.maxPrompts) break;
    const used = perFamily[draft.kind] ?? 0;
    if (used >= (caps[draft.kind] ?? 0)) continue;
    perFamily[draft.kind] = used + 1;
    chosen.push(draft);
  }

  return chosen.map((draft) => {
    const sorted = [...draft.ids].sort((a, b) => {
      const left = candidates[a] as Candidate;
      const right = candidates[b] as Candidate;
      return (
        right.views12m - left.views12m ||
        right.sitelinks - left.sitelinks ||
        Number(left.qid.slice(1)) - Number(right.qid.slice(1))
      );
    });
    const points = pointsForPool(sorted.length);
    const id = `${PREFIX[draft.kind]}:${draft.value}`;
    return {
      id,
      text: draft.text,
      family: FAMILY_OF[draft.kind],
      difficulty: difficultyOf(FAMILY_OF[draft.kind], sorted.length, id),
      answerIds: sorted,
      points,
      tierCounts: allocateTiers(sorted.length),
    };
  });
}
