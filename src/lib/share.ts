export function formatDepth(meters: number): string {
  return `${Math.round(meters).toLocaleString("en-US")} m`;
}

export interface ShareInput {
  mode: "daily" | "endless";
  /** Daily: `#123`. Endless: `Stage 4`. */
  label: string;
  depth: number;
  glyphs: readonly string[];
  url?: string;
}

export function buildShareText(input: ShareInput): string {
  const header =
    input.mode === "daily"
      ? `Psychillion ${input.label} · ${formatDepth(input.depth)}`
      : `Psychillion Endless · ${input.label} · ${formatDepth(input.depth)}`;

  const url = input.url ?? "https://psychillion.app";
  return `${header}\n${input.glyphs.join("")}\n${url}`;
}

export async function copyShareText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard !== undefined) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to the textarea path
  }

  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const copied = document.execCommand("copy");
    document.body.removeChild(area);
    return copied;
  } catch {
    return false;
  }
}
