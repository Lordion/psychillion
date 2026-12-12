"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { buildGlobalIndex, createMatcher } from "@/lib/matching";
import { poolSource } from "@/lib/pool";
import { cycleDeck, dailySeed, fnv1a32, pickPrompts } from "@/lib/seed";
import { clearRun, loadDailyRecord, loadRun, loadStats, saveDailyRecord, saveRun, saveStats, todayUTC } from "@/lib/storage";
import { GATE, LIVES, POINTS_TO_METERS, QUESTIONS_PER_DIVE, TIMER_START, ceilingFor } from "@/lib/timer";
import { tierOfRank } from "@/lib/tiers";
import type {
  Answer,
  AnswerId,
  DiveRecord,
  Pool,
  Prompt,
  QuestionResult,
  RunState,
  TierIndex,
} from "@/types/game";

export type GameMode = "daily" | "endless";
export type GameStatus = "loading" | "error" | "ready" | "playing" | "summary";

export interface RevealInfo {
  result: QuestionResult;
  answer: Answer | null;
  rank: number | null;
  tier: TierIndex | null;
  samples: Answer[];
}

export interface Game {
  mode: GameMode;
  status: GameStatus;
  error: string | null;
  prompt: Prompt | null;
  index: number;
  stage: number;
  questionNumber: number;
  results: QuestionResult[];
  reveal: RevealInfo | null;
  depth: number;
  remaining: number;
  ceiling: number;
  message: string | null;
  shake: number;
  practice: boolean;
  record: DiveRecord | null;
  stagePassed: boolean | null;
  lives: number;
  endReason: "gate" | "bubbles" | null;
  pool: Pool | null;
  start: () => void;
  startPractice: () => void;
  submit: (guess: string) => void;
  skip: () => void;
  next: () => void;
  restart: () => void;
}

function samplesFor(prompt: Prompt, answerById: Map<AnswerId, Answer>): Answer[] {
  const offsets = [0, 2, 5];
  const out: Answer[] = [];
  let cursor = 0;
  for (const tier of offsets) {
    cursor += prompt.tierCounts[tier] ?? 0;
    const id = prompt.answerIds[Math.min(cursor - 1, prompt.answerIds.length - 1)];
    if (id === undefined) continue;
    const answer = answerById.get(id);
    if (answer !== undefined && !out.includes(answer)) out.push(answer);
  }
  return out;
}

function streakOf(results: readonly QuestionResult[]): number {
  let best = 0;
  let current = 0;
  for (const result of results) {
    if (result.timedOut || result.skipped === true) {
      current = 0;
    } else {
      current += 1;
      best = Math.max(best, current);
    }
  }
  return best;
}

export function usePsychillionGame(mode: GameMode): Game {
  const [status, setStatus] = useState<GameStatus>("loading");
  const [error, setError] = useState<string | null>(null);
  const [pool, setPool] = useState<Pool | null>(null);
  const [prompts, setPrompts] = useState<Prompt[]>([]);
  const [index, setIndex] = useState(0);
  const [questionNumber, setQuestionNumber] = useState(1);
  const [results, setResults] = useState<QuestionResult[]>([]);
  const [reveal, setReveal] = useState<RevealInfo | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [shake, setShake] = useState(0);
  const [remaining, setRemaining] = useState(TIMER_START);
  const [run, setRun] = useState<RunState | null>(null);
  const [practice, setPractice] = useState(false);
  const [record, setRecord] = useState<DiveRecord | null>(null);
  const [stagePassed, setStagePassed] = useState<boolean | null>(null);
  const [endReason, setEndReason] = useState<"gate" | "bubbles" | null>(null);

  const startedAt = useRef(0);
  const resolved = useRef(false);
  const timeoutHandler = useRef<() => void>(() => {});
  const runRef = useRef<RunState | null>(null);
  const dateRef = useRef(todayUTC());

  const answerById = useMemo(() => {
    const map = new Map<AnswerId, Answer>();
    for (const answer of pool?.answers ?? []) map.set(answer.id, answer);
    return map;
  }, [pool]);

  const promptById = useMemo(() => {
    const map = new Map<string, Prompt>();
    for (const prompt of pool?.prompts ?? []) map.set(prompt.id, prompt);
    return map;
  }, [pool]);

  const globalIndex = useMemo(
    () => buildGlobalIndex(pool?.answers ?? []),
    [pool],
  );

  const prompt = prompts[index] ?? null;

  const matcher = useMemo(() => {
    if (prompt === null) return null;
    return createMatcher(prompt, answerById, globalIndex);
  }, [prompt, answerById, globalIndex]);

  const ceiling =
    mode === "daily" ? TIMER_START : ceilingFor(questionNumber);

  const divePoints = results.reduce((sum, result) => sum + result.points, 0);
  const depth =
    mode === "daily"
      ? divePoints * POINTS_TO_METERS
      : (run?.depth ?? 0) + divePoints * POINTS_TO_METERS;

  const persistRun = useCallback((nextRun: RunState) => {
    runRef.current = nextRun;
    setRun(nextRun);
    saveRun(nextRun);
  }, []);

  // Load the pool, then restore an endless run or today's daily record.
  useEffect(() => {
    let cancelled = false;

    poolSource
      .load()
      .then((loaded) => {
        if (cancelled) return;
        setPool(loaded);

        if (mode === "endless") {
          const saved = loadRun();
          if (saved !== null && saved.roundIds.length === 7) {
            const restored = saved.roundIds
              .map((id) => loaded.prompts.find((entry) => entry.id === id))
              .filter((entry): entry is Prompt => entry !== undefined);
            if (restored.length === 7) {
              const restoredRun = { ...saved, lives: saved.lives ?? LIVES };
              runRef.current = restoredRun;
              setRun(restoredRun);
              setPrompts(restored);
              setIndex(saved.index);
              setQuestionNumber(saved.questionIndex + 1);
              setResults(saved.stageResults);
              setStatus("playing");
              return;
            }
            clearRun();
          }
          setStatus("ready");
          return;
        }

        const existing = loadDailyRecord(dateRef.current, loaded.poolVersion);
        if (existing !== null) {
          setRecord(existing);
          setResults(existing.questions);
          setStatus("summary");
          return;
        }
        setStatus("ready");
      })
      .catch((cause: unknown) => {
        if (cancelled) return;
        setError(
          cause instanceof Error
            ? cause.message
            : "Could not load the dive data.",
        );
        setStatus("error");
      });

    return () => {
      cancelled = true;
    };
  }, [mode]);

  const finishDaily = useCallback(
    (finalResults: QuestionResult[]) => {
      if (pool === null) return;
      const points = finalResults.reduce((sum, result) => sum + result.points, 0);
      const finished: DiveRecord = {
        date: dateRef.current,
        poolVersion: pool.poolVersion,
        totalPoints: points,
        questions: finalResults,
      };

      if (!practice) {
        saveDailyRecord(finished);

        const stats = loadStats();
        const yesterday = new Date(`${dateRef.current}T00:00:00Z`);
        yesterday.setUTCDate(yesterday.getUTCDate() - 1);
        const yesterdayKey = yesterday.toISOString().slice(0, 10);

        stats.dives += 1;
        stats.bestDepth = Math.max(stats.bestDepth, points * POINTS_TO_METERS);
        if (points === 700) stats.perfectDives += 1;
        stats.bestPromptStreak = Math.max(
          stats.bestPromptStreak,
          streakOf(finalResults),
        );
        for (const result of finalResults) {
          if (result.tier !== null) stats.tierCounts[result.tier] += 1;
        }
        if (stats.lastDailyDate === dateRef.current) {
          // already counted
        } else if (stats.lastDailyDate === yesterdayKey) {
          stats.dailyStreak += 1;
        } else {
          stats.dailyStreak = 1;
        }
        stats.lastDailyDate = dateRef.current;
        saveStats(stats);
      }

      setRecord(finished);
      setResults(finalResults);
      setStatus("summary");
    },
    [pool, practice],
  );

  const finishRun = useCallback(
    (finalResults: QuestionResult[]) => {
      const current = runRef.current;
      if (current === null) return;

      const stats = loadStats();
      const totalMeters =
        current.depth + finalResults.reduce((sum, r) => sum + r.points, 0) * POINTS_TO_METERS;
      stats.dives += 1;
      stats.bestDepth = Math.max(stats.bestDepth, totalMeters);
      stats.bestStage = Math.max(stats.bestStage, current.stage);
      stats.bestPromptStreak = Math.max(
        stats.bestPromptStreak,
        streakOf(finalResults),
      );
      for (const result of finalResults) {
        if (result.tier !== null) stats.tierCounts[result.tier] += 1;
      }
      saveStats(stats);
      clearRun();
      setStatus("summary");
    },
    [],
  );

  const next = useCallback(() => {
    if (reveal === null) return;
    setReveal(null);
    setMessage(null);

    const last = results[results.length - 1];
    const missed = last?.timedOut === true || last?.skipped === true;
    const currentRun = mode === "endless" ? runRef.current : null;
    const lives =
      currentRun === null
        ? LIVES
        : Math.max(0, (currentRun.lives ?? LIVES) - (missed ? 1 : 0));

    if (currentRun !== null && lives === 0) {
      persistRun({ ...currentRun, lives: 0, stageResults: results });
      setEndReason("bubbles");
      finishRun(results);
      return;
    }

    if (index + 1 < QUESTIONS_PER_DIVE) {
      const nextIndex = index + 1;
      setIndex(nextIndex);
      setQuestionNumber((value) => value + 1);
      setRemaining(mode === "daily" ? TIMER_START : ceilingFor(questionNumber + 1));
      if (currentRun !== null) {
        persistRun({
          ...currentRun,
          lives,
          index: nextIndex,
          questionIndex: currentRun.questionIndex + 1,
          stageResults: results,
        });
      }
      return;
    }

    const finalResults = results;

    if (mode === "daily") {
      finishDaily(finalResults);
      return;
    }

    if (currentRun === null) return;
    const points = finalResults.reduce((sum, result) => sum + result.points, 0);
    const passed = points >= GATE;
    setStagePassed(passed);

    if (!passed) {
      persistRun({ ...currentRun, lives, stageResults: finalResults });
      setEndReason("gate");
      finishRun(finalResults);
      return;
    }

    const stats = loadStats();
    stats.dives += 1;
    stats.bestDepth = Math.max(stats.bestDepth, currentRun.depth + points * POINTS_TO_METERS);
    stats.bestStage = Math.max(stats.bestStage, currentRun.stage);
    stats.bestPromptStreak = Math.max(stats.bestPromptStreak, streakOf(finalResults));
    for (const result of finalResults) {
      if (result.tier !== null) stats.tierCounts[result.tier] += 1;
    }
    saveStats(stats);

    const deckIds = pool?.prompts.map((entry) => entry.id) ?? [];
    let cursor = currentRun.cursor + QUESTIONS_PER_DIVE;
    let cycle = currentRun.cycle;
    let deck = currentRun.deck;
    if (cursor + QUESTIONS_PER_DIVE > deck.length) {
      cycle += 1;
      deck = cycleDeck(deckIds, currentRun.seed, cycle);
      cursor = 0;
    }
    const roundIds = pickPrompts(deck, cursor, QUESTIONS_PER_DIVE);
    const roundPrompts = roundIds
      .map((id) => promptById.get(id))
      .filter((entry): entry is Prompt => entry !== undefined);
    if (roundPrompts.length < QUESTIONS_PER_DIVE) {
      finishRun(finalResults);
      return;
    }

    persistRun({
      ...currentRun,
      lives,
      cycle,
      deck,
      cursor,
      roundIds,
      index: 0,
      stage: currentRun.stage + 1,
      questionIndex: currentRun.questionIndex + 1,
      depth: currentRun.depth + points * POINTS_TO_METERS,
      stageResults: [],
    });
    setPrompts(roundPrompts);
    setIndex(0);
    setQuestionNumber((value) => value + 1);
    setRemaining(ceilingFor(questionNumber + 1));
    setResults([]);
    setStagePassed(null);
  }, [reveal, index, results, mode, finishDaily, finishRun, persistRun, pool, promptById, questionNumber]);

  const resolveAnswer = useCallback(
    (id: AnswerId, typed: string) => {
      if (prompt === null) return;
      const rank = prompt.answerIds.indexOf(id);
      if (rank < 0) return;
      const points = prompt.points[rank] ?? 0;
      const tier = tierOfRank(rank, prompt.tierCounts);
      const result: QuestionResult = {
        promptId: prompt.id,
        answerId: id,
        typed,
        points,
        tier,
        timedOut: false,
        msLeft: Math.round(remaining * 1000),
      };
      setResults((previous) => [...previous, result]);
      setReveal({
        result,
        answer: answerById.get(id) ?? null,
        rank: rank + 1,
        tier,
        samples: [],
      });
    },
    [prompt, remaining, answerById],
  );

  const resolveTimeout = useCallback(() => {
    if (prompt === null) return;
    const result: QuestionResult = {
      promptId: prompt.id,
      answerId: null,
      typed: "",
      points: 0,
      tier: null,
      timedOut: true,
      msLeft: 0,
    };
    setResults((previous) => [...previous, result]);
    setReveal({
      result,
      answer: null,
      rank: null,
      tier: null,
      samples: samplesFor(prompt, answerById),
    });
  }, [prompt, answerById]);

  const resolveSkip = useCallback(() => {
    if (prompt === null) return;
    const result: QuestionResult = {
      promptId: prompt.id,
      answerId: null,
      typed: "",
      points: 0,
      tier: null,
      timedOut: false,
      skipped: true,
      msLeft: Math.round(remaining * 1000),
    };
    setResults((previous) => [...previous, result]);
    setReveal({
      result,
      answer: null,
      rank: null,
      tier: null,
      samples: samplesFor(prompt, answerById),
    });
  }, [prompt, remaining, answerById]);

  useEffect(() => {
    timeoutHandler.current = resolveTimeout;
  }, [resolveTimeout]);

  useEffect(() => {
    if (status !== "playing" || reveal !== null) return;
    startedAt.current = Date.now();
    resolved.current = false;

    const tick = () => {
      const left = ceiling - (Date.now() - startedAt.current) / 1000;
      if (left <= 0) {
        setRemaining(0);
        if (!resolved.current) {
          resolved.current = true;
          timeoutHandler.current();
        }
        return;
      }
      setRemaining(left);
    };

    const timer = window.setInterval(tick, 100);
    return () => window.clearInterval(timer);
  }, [status, index, reveal, ceiling]);

  useEffect(() => {
    if (reveal === null) return;
    const timer = window.setTimeout(() => next(), 5_000);
    return () => window.clearTimeout(timer);
  }, [reveal, next]);

  useEffect(() => {
    if (reveal === null) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        next();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [reveal, next]);

  const submit = useCallback(
    (guess: string) => {
      if (reveal !== null || matcher === null) return;
      const trimmed = guess.trim();
      if (trimmed.length === 0) return;

      const match = matcher.match(trimmed);
      if (match.kind === "hit") {
        resolveAnswer(match.id, trimmed);
        return;
      }

      setShake((value) => value + 1);
      if (match.kind === "wrong-prompt") {
        setMessage("Real psychologist — wrong prompt. Keep guessing!");
      } else if (match.kind === "ambiguous") {
        setMessage("Too many matches — try the full name.");
      } else {
        setMessage("Not in this pool — keep guessing!");
      }
    },
    [matcher, reveal, resolveAnswer],
  );

  const begin = useCallback(
    (nextPractice: boolean) => {
      if (pool === null) return;
      const ids = pool.prompts.map((entry) => entry.id);
      setPractice(nextPractice);
      setRecord(null);
      setStagePassed(null);
      setEndReason(null);
      setResults([]);
      setIndex(0);
      setQuestionNumber(1);
      setRemaining(TIMER_START);
      setReveal(null);
      setMessage(null);

      if (mode === "daily") {
        const seed = dailySeed(dateRef.current, pool.poolVersion);
        const ids7 = pickPrompts(cycleDeck(ids, seed, 0), 0, QUESTIONS_PER_DIVE);
        setPrompts(
          ids7
            .map((id) => promptById.get(id))
            .filter((entry): entry is Prompt => entry !== undefined),
        );
      } else {
        const seed = fnv1a32(
          typeof crypto !== "undefined" && "randomUUID" in crypto
            ? crypto.randomUUID()
            : `${Date.now()}:${Math.random()}`,
        );
        const deck = cycleDeck(ids, seed, 0);
        const roundIds = pickPrompts(deck, 0, QUESTIONS_PER_DIVE);
        const initial: RunState = {
          seed,
          cycle: 0,
          deck,
          cursor: 0,
          roundIds,
          index: 0,
          stage: 1,
          lives: LIVES,
          questionIndex: 0,
          depth: 0,
          stageResults: [],
        };
        persistRun(initial);
        setPrompts(
          roundIds
            .map((id) => promptById.get(id))
            .filter((entry): entry is Prompt => entry !== undefined),
        );
      }

      setStatus("playing");
    },
    [pool, mode, promptById, persistRun],
  );

  const start = useCallback(() => begin(false), [begin]);
  const startPractice = useCallback(() => begin(true), [begin]);

  const restart = useCallback(() => {
    clearRun();
    runRef.current = null;
    setRun(null);
    setResults([]);
    setIndex(0);
    setQuestionNumber(1);
    setReveal(null);
    setRecord(null);
    setStagePassed(null);
    setEndReason(null);
    setPractice(false);
    setStatus("ready");
  }, []);

  const visiblePrompt =
    status === "summary" ? null : prompt;

  return {
    mode,
    status,
    error,
    prompt: visiblePrompt,
    index,
    stage: run?.stage ?? 1,
    questionNumber,
    results,
    reveal,
    depth,
    remaining,
    ceiling,
    message,
    shake,
    practice,
    record,
    stagePassed,
    lives:
      mode === "endless"
        ? Math.max(
            0,
            (run?.lives ?? LIVES) -
              (reveal?.result.timedOut === true ||
              reveal?.result.skipped === true
                ? 1
                : 0),
          )
        : LIVES,
    endReason,
    pool,
    start,
    startPractice,
    submit,
    skip: resolveSkip,
    next,
    restart,
  };
}
