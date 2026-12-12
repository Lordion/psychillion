import type { PromptDifficulty, PromptFamily } from "@/types/game";

/**
 * Informational label, not a scoring input. Broad/generic prompts are easy;
 * a named award or a specific university is hard. Derived from the family and
 * the size of the answer pool, and stored on the prompt at seed time so the
 * client never has to guess.
 */
export function difficultyOf(
  family: PromptFamily,
  answers: number,
  id = "",
): PromptDifficulty {
  switch (family) {
    case "award":
      return "hard";
    case "century":
      return "easy";
    case "proponents":
      return "hard";
    case "local":
      return id === "local:concepts" ? "easy" : "medium";
    case "concept":
      if (id === "concept:all") return "easy";
      return answers >= 8 ? "medium" : "hard";
    case "institution":
      return answers >= 50 ? "medium" : "hard";
    case "field":
      return answers >= 40 ? "easy" : answers >= 15 ? "medium" : "hard";
    case "nationality":
      return answers >= 80 ? "easy" : answers >= 25 ? "medium" : "hard";
  }
  return "medium";
}

export const DIFFICULTY_META = {
  easy: { label: "Easy", hint: "Broad prompt", color: "#34d399" },
  medium: { label: "Medium", hint: "Narrower prompt", color: "#fbbf24" },
  hard: { label: "Hard", hint: "Specific award, institution or proponent", color: "#fb7185" },
} as const;
