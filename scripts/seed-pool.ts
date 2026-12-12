import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import {
  buildAnswers,
  buildPrompts,
  cleanTitle,
  makeAliases,
  type Candidate,
  type CandidateFacets,
} from "./lib/prompts";
import { buildCuratedLayer } from "./lib/curated";
import {
  fetchCategories,
  fetchEntityText,
  fetchPageviews,
  JsonCache,
  sparql,
  userAgent,
} from "./lib/wikimedia";
import { fnv1a32 } from "@/lib/seed";
import { fold } from "@/lib/normalize";
import { TIER_POINTS } from "@/lib/tiers";
import {
  GATE,
  MAX_DEPTH,
  POINTS_TO_METERS,
  QUESTIONS_PER_DIVE,
  RAMP_EVERY,
  TIMER_FLOOR,
  TIMER_START,
} from "@/lib/timer";
import type { Pool } from "@/types/game";

const PSYCHOLOGIST = "Q212980";
const EXTRA_OCCUPATIONS = [
  "Q3410028", // psychoanalyst
  "Q1900167", // psychotherapist
];
/** Human-curated roster filter; see ADR 0007. */
const PSYCH_CATEGORY = /(psychologists|psychoanalysts|psychotherapists)/i;
const FACET_PREDICATES = {
  nationality: "P27",
  studied: "P69",
  worked: "P108",
  field: "P101",
  award: "P166",
} as const;

type CliMode = "full" | "curated";

interface Args {
  mode: CliMode;
  limit: number;
  version: number | null;
}

function parseArgs(argv: readonly string[]): Args {
  let mode: CliMode = "full";
  let limit = 400;
  let version: number | null = null;

  for (const arg of argv) {
    if (arg === "--curated") mode = "curated";
    else if (arg === "--full") mode = "full";
    else if (arg.startsWith("--limit=")) limit = Number(arg.slice(8));
    else if (arg.startsWith("--version=")) version = Number(arg.slice(10));
  }

  return { mode, limit, version };
}

function qidOf(uri: string): string {
  return uri.slice(uri.lastIndexOf("/") + 1);
}

function yearOf(iso: string): number | null {
  const match = /^([+-]?\d{1,6})-/.exec(iso);
  if (match === null) return null;
  const year = Number(match[1]);
  return Number.isFinite(year) ? year : null;
}

function formatDate(date: Date): string {
  return [
    date.getUTCFullYear(),
    String(date.getUTCMonth() + 1).padStart(2, "0"),
    String(date.getUTCDate()).padStart(2, "0"),
  ].join("");
}

function pageviewWindow(): { start: string; end: string } {
  const now = new Date();
  // Day 0 of the current month is the last day of the previous month, which is
  // the most recent month with complete data.
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0));
  const start = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - 11, 1));
  return { start: formatDate(start), end: formatDate(end) };
}

function occupationClause(occupations: readonly string[], allow: readonly string[]): string {
  const values = occupations.map((qid) => `wd:${qid}`).join(" ");
  const base = `{ ?item wdt:P106 ?occ . VALUES ?occ { ${values} } }`;
  if (allow.length === 0) return base;
  const allowValues = allow.map((qid) => `wd:${qid}`).join(" ");
  return `${base} UNION { VALUES ?item { ${allowValues} } }`;
}

async function fetchOccupations(cache: JsonCache): Promise<string[]> {
  const rows = await sparql(
    `SELECT ?sub WHERE { ?sub wdt:P279* wd:${PSYCHOLOGIST} . }`,
    cache,
    "subclasses:Q212980",
  );
  const ids = new Set(rows.map((row) => qidOf(row.sub?.value ?? "")));
  ids.add(PSYCHOLOGIST);
  for (const qid of EXTRA_OCCUPATIONS) ids.add(qid);
  return [...ids].filter((qid) => /^Q\d+$/.test(qid));
}

interface CohortEntry {
  qid: string;
  sitelinks: number;
}

async function fetchCohort(
  clause: string,
  cache: JsonCache,
): Promise<CohortEntry[]> {
  const rows = await sparql(
    `SELECT ?item ?sitelinks WHERE {
      ${clause}
      ?item wikibase:sitelinks ?sitelinks .
      ?article schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> .
    }`,
    cache,
    `cohort:all:${fnv1a32(clause)}`,
  );

  const byQid = new Map<string, number>();
  for (const row of rows) {
    const qid = qidOf(row.item?.value ?? "");
    if (!/^Q\d+$/.test(qid)) continue;
    const sitelinks = Number(row.sitelinks?.value ?? 0);
    byQid.set(qid, Math.max(byQid.get(qid) ?? 0, sitelinks));
  }

  return [...byQid.entries()].map(([qid, sitelinks]) => ({ qid, sitelinks }));
}

async function fetchBirthYears(
  clause: string,
  cache: JsonCache,
  label: string,
): Promise<Map<string, number>> {
  const rows = await sparql(
    `SELECT ?item ?dob WHERE {
      ${clause}
      ?article schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> .
      ?item wdt:P569 ?dob .
    }`,
    cache,
    `birth:${label}:${fnv1a32(clause)}`,
  );

  const years = new Map<string, number>();
  for (const row of rows) {
    const qid = qidOf(row.item?.value ?? "");
    const year = yearOf(row.dob?.value ?? "");
    if (!/^Q\d+$/.test(qid) || year === null) continue;
    const previous = years.get(qid);
    if (previous === undefined || year < previous) years.set(qid, year);
  }
  return years;
}

async function fetchFacets(
  clause: string,
  cache: JsonCache,
  label: string,
): Promise<Record<keyof typeof FACET_PREDICATES, Map<string, string[]>>> {
  const out = {
    nationality: new Map<string, string[]>(),
    studied: new Map<string, string[]>(),
    worked: new Map<string, string[]>(),
    field: new Map<string, string[]>(),
    award: new Map<string, string[]>(),
  };

  for (const [kind, predicate] of Object.entries(FACET_PREDICATES) as Array<
    [keyof typeof FACET_PREDICATES, string]
  >) {
    const rows = await sparql(
      `SELECT ?item ?facet WHERE {
        ${clause}
        ?article schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> .
        ?item wdt:${predicate} ?facet .
      }`,
      cache,
      `facet:${predicate}:${label}:${fnv1a32(clause)}`,
    );

    const map = out[kind];
    for (const row of rows) {
      const item = qidOf(row.item?.value ?? "");
      const facet = qidOf(row.facet?.value ?? "");
      if (!/^Q\d+$/.test(item) || !/^Q\d+$/.test(facet)) continue;
      const list = map.get(item);
      if (list === undefined) map.set(item, [facet]);
      else if (!list.includes(facet)) list.push(facet);
    }
  }

  return out;
}

function validate(pool: Pool, mode: CliMode): string[] {
  const errors: string[] = [];
  const minAnswers = mode === "full" ? 2_500 : 100;
  const minPrompts = mode === "full" ? 150 : 15;

  if (pool.answers.length < minAnswers) {
    errors.push(`only ${pool.answers.length} answers (need ${minAnswers})`);
  }
  if (pool.prompts.length < minPrompts) {
    errors.push(`only ${pool.prompts.length} prompts (need ${minPrompts})`);
  }

  const titles = new Set<string>();
  for (const answer of pool.answers) {
    if (titles.has(answer.enwikiTitle)) {
      errors.push(`duplicate enwiki title: ${answer.enwikiTitle}`);
    }
    titles.add(answer.enwikiTitle);
    if (answer.views12m <= 0 && answer.origin !== "PH") {
      errors.push(`no pageviews: ${answer.name}`);
    }
  }

  const answerIds = new Set(pool.answers.map((answer) => answer.id));
  for (const prompt of pool.prompts) {
    const curatedPrompt =
      prompt.family === "concept" ||
      prompt.family === "proponents" ||
      prompt.family === "contribution" ||
      prompt.family === "local";
    const minimum =
      prompt.family === "proponents"
        ? 3
        : prompt.family === "contribution"
          ? 2
          : curatedPrompt
            ? 4
            : 12;
    if (prompt.answerIds.length < minimum) {
      errors.push(`prompt "${prompt.text}" has ${prompt.answerIds.length} answers`);
    }
    if (prompt.answerIds.length !== prompt.points.length) {
      errors.push(`prompt "${prompt.text}" has mismatched points`);
    }
    if (!curatedPrompt && !prompt.tierCounts.every((count) => count > 0)) {
      errors.push(`prompt "${prompt.text}" has an empty tier`);
    }
    for (const id of prompt.answerIds) {
      if (!answerIds.has(id)) errors.push(`prompt "${prompt.text}" has bad answer ${id}`);
    }
  }

  return errors;
}

async function nextVersion(): Promise<number> {
  const dir = path.join(process.cwd(), "public", "data");
  try {
    const files = await readdir(dir);
    let max = 0;
    for (const file of files) {
      const match = /^psychologists-pool\.v(\d+)\.json$/.exec(file);
      if (match !== null) max = Math.max(max, Number(match[1]));
    }
    return max + 1;
  } catch {
    return 1;
  }
}

async function main(): Promise<void> {
  try {
    process.loadEnvFile(path.join(process.cwd(), ".env.local"));
  } catch {
    // No .env.local: userAgent() will explain what is missing.
  }

  const args = parseArgs(process.argv.slice(2));
  const contact = userAgent(); // fail fast, before any request

  const window = pageviewWindow();
  const [sparqlCache, entityCache, pageviewCache, categoryCache] = [
    new JsonCache("sparql.json"),
    new JsonCache("entities.json"),
    new JsonCache("pageviews.json"),
    new JsonCache("categories.json"),
  ];
  await Promise.all([
    sparqlCache.load(),
    entityCache.load(),
    pageviewCache.load(),
    categoryCache.load(),
  ]);

  const allow = JSON.parse(
    await readFile(path.join(process.cwd(), "scripts/data/allowlist.json"), "utf8").catch(
      () => '{"qids":[]}',
    ),
  ) as { qids?: string[] };
  const allowQids = allow.qids ?? [];

  console.log(`mode=${args.mode} window=${window.start}-${window.end}`);
  console.log(`ua=${contact}`);

  const occupations = await fetchOccupations(sparqlCache);
  console.log(`occupations: ${occupations.length} (incl. subclasses)`);

  const clause = occupationClause(occupations, allowQids);
  const cohort = await fetchCohort(clause, sparqlCache);
  console.log(`cohort: ${cohort.length} entities with an enwiki sitelink`);

  const cohortQids = cohort.map((entry) => entry.qid);
  const windowLabel = `${window.start}-${window.end}`;

  const birthYears = await fetchBirthYears(
    clause,
    sparqlCache,
    `${args.mode}-${windowLabel}`,
  );
  console.log(`birth years: ${birthYears.size}`);

  const facets = await fetchFacets(
    clause,
    sparqlCache,
    `${args.mode}-${windowLabel}`,
  );

  const facetQids = new Set<string>();
  for (const map of Object.values(facets)) {
    for (const list of map.values()) for (const qid of list) facetQids.add(qid);
  }

  const text = await fetchEntityText([...cohortQids, ...facetQids], entityCache);
  console.log(`entity text: ${text.size} labels/titles`);
  await sparqlCache.flush();

  // Wikidata's occupation data includes people who merely studied psychology
  // (Ted Bundy, Monica Lewinsky, Ben Carson). Wikipedia's category tree is
  // human-curated, so it decides who is actually in the roster.
  const allowSet = new Set(allowQids);
  const categoryTitles: string[] = [];
  for (const entry of cohort) {
    const title = text.get(entry.qid)?.enwikiTitle;
    if (title !== undefined && title !== null && !allowSet.has(entry.qid)) {
      categoryTitles.push(title);
    }
  }
  const categories = await fetchCategories(categoryTitles, categoryCache);

  const rosterAll = cohort.filter((entry) => {
    if (allowSet.has(entry.qid)) return true;
    const title = text.get(entry.qid)?.enwikiTitle;
    if (title === undefined || title === null) return false;
    const list = categories.get(title.replace(/_/g, " "));
    return list !== undefined && list.some((name) => PSYCH_CATEGORY.test(name));
  });
  const droppedNoCategory = cohort.length - rosterAll.length;
  console.log(
    `roster: ${rosterAll.length}/${cohort.length} after category filter`,
  );

  const block = JSON.parse(
    await readFile(
      path.join(process.cwd(), "scripts/data/blocklist.json"),
      "utf8",
    ).catch(() => '{"names":[]}'),
  ) as { names?: string[] };
  const blockedNames = new Set(
    (block.names ?? []).map((name) => fold(cleanTitle(name))),
  );

  const rosterFiltered = rosterAll.filter((entry) => {
    const title = text.get(entry.qid)?.enwikiTitle;
    if (title === undefined || title === null) return true;
    return !blockedNames.has(fold(cleanTitle(title)));
  });
  const droppedBlocked = rosterAll.length - rosterFiltered.length;
  console.log(`blocklist: ${droppedBlocked} removed`);

  const roster =
    args.mode === "curated"
      ? [...rosterFiltered]
          .sort((a, b) => b.sitelinks - a.sitelinks)
          .slice(0, args.limit)
      : rosterFiltered;

  if (args.mode === "curated") {
    console.log(`curated: top ${roster.length} roster members by sitelink count`);
  }

  const pageviews = new Map<string, { views: number; months: number }>();
  let done = 0;
  let droppedNoTitle = 0;

  for (const entry of roster) {
    const title = text.get(entry.qid)?.enwikiTitle;
    if (title === undefined || title === null) {
      droppedNoTitle += 1;
      continue;
    }
    const total = await fetchPageviews(
      title,
      window.start,
      window.end,
      pageviewCache,
    );
    if (total !== null) pageviews.set(entry.qid, total);
    done += 1;
    if (done % 25 === 0) {
      await pageviewCache.flush();
      console.log(`  pageviews ${done}/${roster.length}`);
    }
  }
  await pageviewCache.flush();

  const labels = new Map<string, string>();
  for (const [qid, entity] of text) labels.set(qid, entity.label);

  let droppedNoViews = 0;
  const candidates: Candidate[] = [];

  for (const entry of roster) {
    const entity = text.get(entry.qid);
    if (entity === undefined || entity.enwikiTitle === null) {
      droppedNoTitle += 1;
      continue;
    }
    const total = pageviews.get(entry.qid);
    if (total === undefined || total.months < 6 || total.views <= 0) {
      droppedNoViews += 1;
      continue;
    }

    const name = cleanTitle(entity.enwikiTitle);
    if (name.length < 3) {
      droppedNoTitle += 1;
      continue;
    }

    const candidateFacets: CandidateFacets = {
      nationality: facets.nationality.get(entry.qid) ?? [],
      studied: facets.studied.get(entry.qid) ?? [],
      worked: facets.worked.get(entry.qid) ?? [],
      field: facets.field.get(entry.qid) ?? [],
      award: facets.award.get(entry.qid) ?? [],
    };

    candidates.push({
      qid: entry.qid,
      name,
      description: entity.description,
      enwikiTitle: entity.enwikiTitle,
      aliases: makeAliases(name, entity.aliases),
      views12m: total.views,
      sitelinks: entry.sitelinks,
      birthYear: birthYears.get(entry.qid) ?? null,
      facets: candidateFacets,
    });
  }

  console.log(
    `candidates: ${candidates.length} (dropped ${droppedNoTitle} without title, ${droppedNoViews} without pageviews)`,
  );

  const answers = buildAnswers(candidates);
  const generatedPrompts = buildPrompts(candidates, labels, { maxPrompts: 250, caps: {} });

  const curated = await buildCuratedLayer({
    answers,
    cache: pageviewCache,
    start: window.start,
    end: window.end,
  });
  await pageviewCache.flush();

  const allAnswers = [...answers, ...curated.answers];
  const allPrompts = [...generatedPrompts, ...curated.prompts];
  console.log(
    `curated: ${curated.counts.concepts} concepts, ${curated.counts.conceptPrompts} concept prompts, ` +
      `${curated.counts.contributionPrompts} contribution prompts, ` +
      `${curated.counts.proponentPrompts} proponent prompts, ${curated.counts.localAnswers} PH answers, ` +
      `${curated.counts.localPrompts} PH prompts (${curated.counts.droppedConcepts} concepts dropped, ` +
      `${curated.counts.unmatchedProponents} proponents not in roster)`,
  );

  const version = args.version ?? (await nextVersion());
  const pool: Pool = {
    poolVersion: version,
    generatedAt: new Date().toISOString(),
    pageviewWindow: { start: window.start, end: window.end },
    sourceCounts: {
      occupations: occupations.length,
      cohort: cohort.length,
      selected: roster.length,
      answers: allAnswers.length,
      prompts: allPrompts.length,
      droppedNoTitle,
      droppedNoViews,
      droppedNoCategory,
      droppedBlocked,
      cachedPageviews: pageviewCache.size,
      concepts: curated.counts.concepts,
      conceptPrompts: curated.counts.conceptPrompts,
      contributionPrompts: curated.counts.contributionPrompts,
      proponentPrompts: curated.counts.proponentPrompts,
      localAnswers: curated.counts.localAnswers,
      localPrompts: curated.counts.localPrompts,
    },
    constants: {
      points: TIER_POINTS,
      gate: GATE,
      timerStart: TIMER_START,
      timerFloor: TIMER_FLOOR,
      rampEvery: RAMP_EVERY,
      questionsPerDive: QUESTIONS_PER_DIVE,
      pointsToMeters: POINTS_TO_METERS,
      maxDepth: MAX_DEPTH,
    },
    answers: allAnswers,
    prompts: allPrompts,
  };

  const errors = validate(pool, args.mode);
  if (errors.length > 0) {
    console.error("\nQA failed — nothing written:");
    for (const error of errors.slice(0, 20)) console.error(`  - ${error}`);
    if (errors.length > 20) console.error(`  ... and ${errors.length - 20} more`);
    process.exit(1);
  }

  const dataDir = path.join(process.cwd(), "public", "data");
  await mkdir(dataDir, { recursive: true });
  const file = path.join(dataDir, `psychologists-pool.v${version}.json`);
  await writeFile(file, JSON.stringify(pool));

  await mkdir(path.join(process.cwd(), "src", "data"), { recursive: true });
  await writeFile(
    path.join(process.cwd(), "src", "data", "pool-version.ts"),
    "// Generated by scripts/seed-pool.ts — do not edit by hand.\n" +
      `export const POOL_VERSION = ${version};\n`,
  );

  const sortedPrompts = [...allPrompts].sort((a, b) => b.answerIds.length - a.answerIds.length);
  console.log(`\nwrote ${path.relative(process.cwd(), file)}`);
  console.log(`answers=${allAnswers.length} prompts=${allPrompts.length}`);
  for (const prompt of allPrompts.slice(0, 12)) {
    console.log(`  ${String(prompt.answerIds.length).padStart(3)}  ${prompt.text}`);
  }
  if (sortedPrompts.length > 12) console.log(`  ... ${sortedPrompts.length - 12} more`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
