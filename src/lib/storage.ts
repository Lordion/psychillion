import type { DiveRecord, RunState, Stats } from "@/types/game";

const PREFIX = "psychillion:v1";

export function todayUTC(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function emptyStats(): Stats {
  return {
    dives: 0,
    bestDepth: 0,
    perfectDives: 0,
    dailyStreak: 0,
    lastDailyDate: null,
    bestStage: 0,
    bestPromptStreak: 0,
    tierCounts: [0, 0, 0, 0, 0, 0],
  };
}

function read<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Private mode / quota: the game still works, it just forgets.
  }
}

export function loadStats(): Stats {
  const stored = read<Partial<Stats>>(`${PREFIX}:stats`, {});
  return { ...emptyStats(), ...stored };
}

export function saveStats(stats: Stats): void {
  write(`${PREFIX}:stats`, stats);
}

export function dailyRecordKey(date: string, poolVersion: number): string {
  return `${PREFIX}:daily:${date}:${poolVersion}`;
}

export function loadDailyRecord(
  date: string,
  poolVersion: number,
): DiveRecord | null {
  return read<DiveRecord | null>(dailyRecordKey(date, poolVersion), null);
}

export function saveDailyRecord(record: DiveRecord): void {
  write(dailyRecordKey(record.date, record.poolVersion), record);
}

export function loadRun(): RunState | null {
  return read<RunState | null>(`${PREFIX}:run`, null);
}

export function saveRun(run: RunState): void {
  write(`${PREFIX}:run`, run);
}

export function clearRun(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(`${PREFIX}:run`);
}
