import type { QuestionResult } from "@/types/game";

/** A miss is a timeout or a skip; a wrong guess is neither. */
export function isMiss(result: QuestionResult): boolean {
  return result.timedOut === true || result.skipped === true;
}

/**
 * Bubbles belong to the endless run only. The daily has seven prompts and no
 * lives, so a miss there costs points, never a life. Keeping the rule in one
 * pure function means the UI and the state machine cannot drift apart.
 */
export function livesAfter(
  lives: number,
  result: QuestionResult,
  mode: "daily" | "endless",
): number {
  if (mode !== "endless") return lives;
  return Math.max(0, lives - (isMiss(result) ? 1 : 0));
}
