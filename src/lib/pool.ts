import { POOL_VERSION } from "@/data/pool-version";
import type { Pool } from "@/types/game";

export interface PoolSource {
  load(): Promise<Pool>;
}

function isPool(value: unknown): value is Pool {
  if (typeof value !== "object" || value === null) return false;
  const pool = value as Partial<Pool>;
  return (
    typeof pool.poolVersion === "number" &&
    Array.isArray(pool.answers) &&
    Array.isArray(pool.prompts) &&
    pool.answers.length > 0 &&
    pool.prompts.length > 0 &&
    typeof pool.constants === "object"
  );
}

let pending: Promise<Pool> | null = null;

export class StaticPoolSource implements PoolSource {
  async load(): Promise<Pool> {
    if (pending !== null) return pending;

    pending = fetch(`/data/psychologists-pool.v${POOL_VERSION}.json`)
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`Could not load the dive data (${response.status}).`);
        }
        const data: unknown = await response.json();
        if (!isPool(data)) throw new Error("The dive data is malformed.");
        return data;
      })
      .catch((error: unknown) => {
        pending = null;
        throw error;
      });

    return pending;
  }
}

export const poolSource: PoolSource = new StaticPoolSource();
