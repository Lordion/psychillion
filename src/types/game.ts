export type AnswerId = number;

export type AnswerKind = "person" | "concept";
export type AnswerOrigin = "global" | "PH";
export type PromptDifficulty = "easy" | "medium" | "hard";

export type TierIndex = 0 | 1 | 2 | 3 | 4 | 5;
export type TierCounts = [number, number, number, number, number, number];

export interface Answer {
  id: AnswerId;
  qid: string;
  /** Canonical display name, derived from the English Wikipedia title. */
  name: string;
  /** `fold(name)`, precomputed at seed time. */
  normalizedName: string;
  aliases: string[];
  normalizedAliases: string[];
  surname: string;
  enwikiTitle: string;
  views12m: number;
  sitelinks: number;
  kind: AnswerKind;
  /** One-line "known for" explanation shown at the reveal. */
  note: string;
  origin: AnswerOrigin;
}

export type PromptFamily =
  | "nationality"
  | "institution"
  | "field"
  | "award"
  | "century"
  | "concept"
  | "contribution"
  | "proponents"
  | "local";

export interface Prompt {
  id: string;
  text: string;
  family: PromptFamily;
  difficulty: PromptDifficulty;
  answerIds: AnswerId[];
  /** Parallel to `answerIds`. */
  points: number[];
  tierCounts: TierCounts;
}

export interface PoolConstants {
  points: TierCounts;
  gate: number;
  timerStart: number;
  timerFloor: number;
  rampEvery: number;
  questionsPerDive: number;
  pointsToMeters: number;
  maxDepth: number;
}

export interface Pool {
  poolVersion: number;
  generatedAt: string;
  pageviewWindow: { start: string; end: string };
  sourceCounts: Record<string, number>;
  constants: PoolConstants;
  answers: Answer[];
  prompts: Prompt[];
}

export type MatchVia = "name" | "alias" | "surname" | "fuzzy";

export type Match =
  | { kind: "hit"; id: AnswerId; via: MatchVia; score?: number }
  | { kind: "wrong-prompt"; id: AnswerId }
  | { kind: "ambiguous"; ids: AnswerId[] }
  | { kind: "unknown" };

export interface QuestionResult {
  promptId: string;
  answerId: AnswerId | null;
  typed: string;
  points: number;
  tier: TierIndex | null;
  timedOut: boolean;
  /** True when the player pressed Skip; counts as a miss. */
  skipped?: boolean;
  msLeft: number;
}

export interface DiveRecord {
  date: string;
  poolVersion: number;
  totalPoints: number;
  questions: QuestionResult[];
}

export interface RunState {
  seed: number;
  /** 1-based stage number. */
  stage: number;
  /** Bubbles left in the run. */
  lives: number;
  /** 0-based count of answered questions in the run. */
  questionIndex: number;
  depth: number;
  roundIds: string[];
  /** 0-based index within the current stage. */
  index: number;
  stageResults: QuestionResult[];
  /** Prompt ids already used in this run, to avoid repeats. */
  used: string[];
}

export interface Stats {
  dives: number;
  bestDepth: number;
  perfectDives: number;
  dailyStreak: number;
  lastDailyDate: string | null;
  bestStage: number;
  bestPromptStreak: number;
  tierCounts: TierCounts;
}
