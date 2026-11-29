import { html } from "lit";
import type { CamoMatchRanges } from "../behavior/matcher.ts";

const STYLE =
  "background: var(--camo-speed-search-highlight-color, color-mix(in srgb, var(--camo-color-primary) 28%, transparent)); color: var(--camo-speed-search-highlight-text-color, inherit); border-radius: 2px";

/** A text with its matched parts marked. */
export function highlighted(text: string, ranges: CamoMatchRanges | undefined): unknown {
  if (ranges === undefined || ranges.length === 0) return text;
  const parts: unknown[] = [];
  let at = 0;
  for (const [start, end] of ranges) {
    parts.push(
      text.slice(at, start),
      html`<mark part="match" style=${STYLE}>${text.slice(start, end)}</mark>`,
    );
    at = end;
  }
  parts.push(text.slice(at));
  return parts;
}
