import type { PromptDifficulty, PromptFamily } from "@/types/game";

/**
 * Informational label and the input to the dive-composition quotas.
 *
 * - easy: generic — nationality, birth century, the broad "name a concept".
 * - medium: educational — a school of thought, a field, a concept family.
 * - hard: specific — a named award, a named university, one concept's proponents.
 *
 * Derived from the family (and, for concept prompts, the id) at seed time and
 * stored on the prompt, so the client never has to guess.
 */
export function difficultyOf(
  family: PromptFamily,
  id = "",
): PromptDifficulty {
  switch (family) {
    case "century":
    case "contribution":
      return "easy";
    case "field":
      return "medium";
    case "concept":
      return id === "concept:all" ? "easy" : "medium";
    case "local":
      return id === "local:concepts" ? "easy" : "medium";
    case "nationality":
    case "institution":
    case "award":
    case "proponents":
      return "hard";
  }
  return "medium";
}

export const DIFFICULTY_META = {
  easy: { label: "Easy", hint: "Broad, generic prompt", color: "#34d399" },
  medium: { label: "Medium", hint: "School, field or concept", color: "#fbbf24" },
  hard: { label: "Hard", hint: "Specific award, institution or proponent", color: "#fb7185" },
} as const;
