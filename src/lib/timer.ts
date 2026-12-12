/**
 * Timer ramp (ADR 0004). The ceiling is derived from the question index,
 * never stored: a corrupted save cannot mint extra seconds.
 */

export const QUESTIONS_PER_DIVE = 7;
export const TIMER_START = 25;
export const TIMER_FLOOR = 10;
export const RAMP_AFTER = 7;
export const RAMP_EVERY = 5;
export const GATE = 250;
export const LIVES = 3;
export const POINTS_TO_METERS = 10;
export const MAX_DEPTH = 700 * POINTS_TO_METERS;

/**
 * Seconds allowed for the 1-based `questionIndex` of a run.
 * 25 for Q1-7, then -1s every 5 questions, floored at 10 (Q82+).
 */
export function ceilingFor(questionIndex: number): number {
  const over = Math.max(0, questionIndex - RAMP_AFTER);
  return Math.max(TIMER_FLOOR, TIMER_START - Math.ceil(over / RAMP_EVERY));
}
