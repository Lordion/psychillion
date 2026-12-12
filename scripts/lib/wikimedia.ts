import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { fnv1a32 } from "@/lib/seed";

const CACHE_DIR = path.join(process.cwd(), "scripts", ".cache");
const MIN_GAP_MS = 340;
const MAX_ATTEMPTS = 4;

let lastRequestAt = 0;

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function userAgent(): string {
  const contact = process.env.WIKIMEDIA_UA_CONTACT;
  if (!contact) {
    throw new Error(
      "WIKIMEDIA_UA_CONTACT is unset. Add it to .env.local, e.g.\n" +
        '  WIKIMEDIA_UA_CONTACT="you@example.com"\n' +
        "Wikimedia requires a reachable contact in the User-Agent.",
    );
  }
  return `PsychillionSeeder/1.0 (${contact})`;
}

export class JsonCache {
  private data: Record<string, unknown> = {};
  private dirty = 0;
  private readonly file: string;

  constructor(name: string) {
    this.file = path.join(CACHE_DIR, name);
  }

  async load(): Promise<void> {
    try {
      const raw = await readFile(this.file, "utf8");
      this.data = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      this.data = {};
    }
  }

  get<T>(key: string): T | undefined {
    return this.data[key] as T | undefined;
  }

  has(key: string): boolean {
    return Object.prototype.hasOwnProperty.call(this.data, key);
  }

  set(key: string, value: unknown): void {
    this.data[key] = value;
    this.dirty += 1;
  }

  get size(): number {
    return Object.keys(this.data).length;
  }

  async flush(): Promise<void> {
    if (this.dirty === 0) return;
    await mkdir(CACHE_DIR, { recursive: true });
    await writeFile(this.file, JSON.stringify(this.data));
    this.dirty = 0;
  }
}

interface RequestOptions {
  method?: "GET" | "POST";
  headers?: Record<string, string>;
  body?: string;
  cache?: JsonCache;
  cacheKey?: string;
}

/**
 * Serialized, rate-limited fetch. One request at a time with a fixed gap keeps
 * us around 3 req/s (~180/min), below Wikimedia's 200/min unauthenticated line.
 * 404 is a legitimate "no data" answer; everything else retries with backoff.
 */
export async function fetchJson<T>(
  url: string,
  options: RequestOptions = {},
): Promise<T | null> {
  const { method = "GET", headers = {}, body, cache, cacheKey } = options;

  if (cache && cacheKey) {
    const cached = cache.get<T>(cacheKey);
    if (cached !== undefined) return cached;
  }

  let attempt = 0;
  for (;;) {
    attempt += 1;
    const wait = Math.max(0, lastRequestAt + MIN_GAP_MS - Date.now());
    if (wait > 0) await sleep(wait);
    lastRequestAt = Date.now();

    const response = await fetch(url, {
      method,
      headers: {
        "User-Agent": userAgent(),
        Accept: "application/json",
        ...(method === "POST"
          ? { "Content-Type": "application/x-www-form-urlencoded" }
          : {}),
        ...headers,
      },
      ...(body === undefined ? {} : { body }),
      signal: AbortSignal.timeout(120_000),
    }).catch(async (error: unknown) => {
      if (attempt >= MAX_ATTEMPTS) throw error;
      await sleep(2_000 * attempt);
      return null;
    });

    if (response === null) continue;

    if (response.status === 404) return null;

    if (response.status === 429 || response.status >= 500) {
      if (attempt >= MAX_ATTEMPTS) {
        throw new Error(`${response.status} after ${attempt} attempts: ${url}`);
      }
      const retryAfter = Number(response.headers.get("retry-after"));
      await sleep(
        Number.isFinite(retryAfter) && retryAfter > 0
          ? retryAfter * 1000
          : 2_000 * attempt,
      );
      continue;
    }

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`${response.status} ${text.slice(0, 200)} (${url})`);
    }

    const json = (await response.json()) as T;
    if (cache && cacheKey) cache.set(cacheKey, json);
    return json;
  }
}

interface SparqlResponse {
  results: {
    bindings: Array<Record<string, { type: string; value: string }>>;
  };
}

export async function sparql(
  query: string,
  cache: JsonCache,
  cacheKey: string,
): Promise<SparqlResponse["results"]["bindings"]> {
  const body = new URLSearchParams({ query }).toString();
  const result = await fetchJson<SparqlResponse>(
    "https://query.wikidata.org/sparql",
    {
      method: "POST",
      headers: { Accept: "application/sparql-results+json" },
      body,
      cache,
      cacheKey,
    },
  );
  if (result === null) throw new Error(`SPARQL returned no body (${cacheKey})`);
  return result.results.bindings;
}

interface WbGetEntitiesResponse {
  entities: Record<
    string,
    {
      missing?: string;
      labels?: Record<string, { value: string }>;
      descriptions?: Record<string, { value: string }>;
      aliases?: Record<string, Array<{ value: string }>>;
      sitelinks?: Record<string, { title: string }>;
    }
  >;
}

export interface EntityText {
  qid: string;
  label: string;
  description: string;
  aliases: string[];
  enwikiTitle: string | null;
}

export async function fetchEntityText(
  qids: readonly string[],
  cache: JsonCache,
): Promise<Map<string, EntityText>> {
  const out = new Map<string, EntityText>();
  const unique = [...new Set(qids)];

  for (let start = 0; start < unique.length; start += 50) {
    const batch = unique.slice(start, start + 50);
    const cacheKey = `wb:v2:${batch.join("|")}`;
    let data = cache.get<WbGetEntitiesResponse>(cacheKey);

    if (data === undefined) {
      const params = new URLSearchParams({
        action: "wbgetentities",
        ids: batch.join("|"),
        props: "labels|aliases|sitelinks|descriptions",
        languages: "en",
        sitefilter: "enwiki",
        format: "json",
        formatversion: "2",
      });
      data =
        (await fetchJson<WbGetEntitiesResponse>(
          `https://www.wikidata.org/w/api.php?${params.toString()}`,
          {},
        )) ?? { entities: {} };
      cache.set(cacheKey, data);
    }

    for (const qid of batch) {
      const entity = data.entities?.[qid];
      if (!entity || entity.missing !== undefined) continue;
      const label = entity.labels?.en?.value;
      if (!label) continue;
      out.set(qid, {
        qid,
        label,
        description: entity.descriptions?.en?.value ?? "",
        aliases: (entity.aliases?.en ?? []).map((alias) => alias.value),
        enwikiTitle: entity.sitelinks?.enwiki?.title ?? null,
      });
    }

    if ((start / 50) % 3 === 2) await cache.flush();
  }

  await cache.flush();
  return out;
}

interface PageviewResponse {
  items?: Array<{ timestamp: string; views: number }>;
}

export interface PageviewTotal {
  views: number;
  months: number;
}

interface CategoriesResponse {
  query?: {
    pages?: Array<{
      title: string;
      missing?: boolean;
      categories?: Array<{ title: string }>;
    }>;
  };
  continue?: Record<string, string>;
}

/**
 * English Wikipedia categories for a batch of article titles. Categories are
 * human-curated, which is what makes them usable as a roster filter: Wikidata's
 * `occupation: psychologist` includes people like Ted Bundy and Monica Lewinsky.
 *
 * `cllimit=max` caps one *response* at 500 categories, not one title. A 50-title
 * batch routinely needs several pages, so the continuation token must be
 * followed — otherwise notable people whose categories land on page two are
 * silently dropped (Bandura, Erikson, Zimbardo, Ainsworth…).
 */
export async function fetchCategories(
  titles: readonly string[],
  cache: JsonCache,
): Promise<Map<string, string[]>> {
  const out = new Map<string, string[]>();
  const unique = [...new Set(titles.map((title) => title.replace(/_/g, " ")))];

  for (let start = 0; start < unique.length; start += 50) {
    const batch = unique.slice(start, start + 50);
    const cacheKey = `cat:v2:${fnv1a32(batch.join("|"))}`;
    let merged = cache.get<Record<string, string[]>>(cacheKey);

    if (merged === undefined) {
      merged = {};
      let params: Record<string, string> = {
        action: "query",
        prop: "categories",
        cllimit: "max",
        titles: batch.join("|"),
        format: "json",
        formatversion: "2",
      };

      for (let page = 0; page < 20; page += 1) {
        const data = await fetchJson<CategoriesResponse>(
          `https://en.wikipedia.org/w/api.php?${new URLSearchParams(params).toString()}`,
          {},
        );
        if (data === null) break;

        for (const entry of data.query?.pages ?? []) {
          if (entry.missing === true) continue;
          const list = merged[entry.title] ?? [];
          for (const category of entry.categories ?? []) {
            const name = category.title.replace(/^Category:/, "");
            if (!list.includes(name)) list.push(name);
          }
          merged[entry.title] = list;
        }

        if (data.continue === undefined) break;
        params = { ...params, ...data.continue };
      }

      cache.set(cacheKey, merged);
    }

    for (const [title, categories] of Object.entries(merged)) {
      out.set(title, categories);
    }

    if ((start / 50) % 10 === 9) await cache.flush();
  }

  await cache.flush();
  return out;
}

export async function fetchPageviews(
  title: string,
  start: string,
  end: string,
  cache: JsonCache,
): Promise<PageviewTotal | null> {
  const cacheKey = `pv:${title}@${start}-${end}`;
  const cached = cache.get<PageviewTotal | null>(cacheKey);
  if (cached !== undefined) return cached;

  const url =
    "https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/" +
    `en.wikipedia/all-access/user/${encodeURIComponent(title)}/monthly/${start}/${end}`;

  const data = await fetchJson<PageviewResponse>(url, {});
  const result: PageviewTotal | null =
    data?.items && data.items.length > 0
      ? {
          views: data.items.reduce((sum, item) => sum + item.views, 0),
          months: data.items.length,
        }
      : null;

  // Negative results are cached too: a 404 will not become 200 on retry today.
  cache.set(cacheKey, result);
  return result;
}
