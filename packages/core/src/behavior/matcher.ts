// Matching typed text against labels, for speed search and the command palette (base CamoSpeedSearch note). Pure, so
// it is tested with no window. Case and accents are ignored; ranges are `[start, end)` in the text as written.

import type { CamoMatchKind } from "../skin/types.ts";

export type { CamoMatchKind } from "../skin/types.ts";

/** The parts of a text that matched, `[start, end)`. */
export type CamoMatchRanges = readonly (readonly [number, number])[];

export interface CamoMatchResult {
  ranges: CamoMatchRanges;
  /** Higher is better; only comparable between results of one query. */
  score: number;
}

// One folded code unit per code unit, so indices stay those of the text.
function fold(text: string): string {
  let out = "";
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    out += (c.normalize("NFD")[0] ?? c).toLowerCase()[0] ?? c;
  }
  return out;
}

/** Whether a word starts at `i`: the start, after a separator, an upper-case letter or the first digit of a number. */
function startsWord(text: string, i: number): boolean {
  if (i === 0) return true;
  const before = text[i - 1]!;
  const at = text[i]!;
  if (!/[\p{L}\p{N}]/u.test(before)) return /[\p{L}\p{N}]/u.test(at);
  if (/\p{Lu}/u.test(at) && !/\p{Lu}/u.test(before)) return true;
  return /\p{N}/u.test(at) && !/\p{N}/u.test(before);
}

function rangesOf(indices: readonly number[]): [number, number][] {
  const ranges: [number, number][] = [];
  for (const i of indices) {
    const last = ranges.at(-1);
    if (last !== undefined && last[1] === i) last[1] = i + 1;
    else ranges.push([i, i + 1]);
  }
  return ranges;
}

// Each character of the query continues the current word or starts a later one: `fLog` matches `featureLogin`.
function humps(query: string, text: string, folded: string): number[] | null {
  const failed = new Set<number>();
  const walk = (q: number, from: number, chosen: number[]): number[] | null => {
    if (q === query.length) return chosen;
    const state = q * (text.length + 1) + from;
    if (failed.has(state)) return null;
    for (let i = from; i < text.length; i++) {
      if (folded[i] !== query[q]) continue;
      if (!(i === from && chosen.length > 0) && !startsWord(text, i)) continue;
      const found = walk(q + 1, i + 1, [...chosen, i]);
      if (found !== null) return found;
    }
    failed.add(state);
    return null;
  };
  return walk(0, 0, []);
}

// The query's characters in order, preferring word starts and runs.
function fuzzy(query: string, text: string, folded: string): CamoMatchResult | null {
  const chosen: number[] = [];
  let from = 0;
  let score = 0;
  for (let q = 0; q < query.length; q++) {
    const next = folded.indexOf(query[q]!, from);
    if (next < 0) return null;
    let at = next;
    const run = chosen.length > 0 && next === from;
    if (!run) {
      // A later word start is worth more than an earlier letter inside a word, if the rest still follows it.
      for (let i = next; i < text.length; i++) {
        if (folded[i] === query[q] && startsWord(text, i) && inOrder(query, q + 1, folded, i + 1)) {
          at = i;
          break;
        }
      }
    }
    score += 1 + (startsWord(text, at) ? 8 : 0) + (chosen.at(-1) === at - 1 ? 5 : 0);
    score -= Math.min(at - from, 6) / 4;
    chosen.push(at);
    from = at + 1;
  }
  // Among equals the shorter text wins.
  return { ranges: rangesOf(chosen), score: score - text.length / 100 };
}

function inOrder(query: string, q: number, folded: string, from: number): boolean {
  let at = from;
  for (let i = q; i < query.length; i++) {
    const next = folded.indexOf(query[i]!, at);
    if (next < 0) return false;
    at = next + 1;
  }
  return true;
}

/** The match of `query` in `text`, or `null`. An empty query matches everything, with nothing highlighted. */
export function camoMatch(
  query: string,
  text: string,
  kind: CamoMatchKind = "auto",
): CamoMatchResult | null {
  if (query === "") return { ranges: [], score: 0 };
  const q = fold(query);
  const t = fold(text);
  if (kind === "prefix" || kind === "auto") {
    if (t.startsWith(q)) return { ranges: [[0, q.length]], score: 300 - text.length / 100 };
    if (kind === "prefix") return null;
  }
  if (kind === "substring" || kind === "auto") {
    const at = t.indexOf(q);
    if (at >= 0) return { ranges: [[at, at + q.length]], score: 200 - at - text.length / 100 };
    if (kind === "substring") return null;
  }
  if (kind === "fuzzy") return fuzzy(q, text, t);
  const found = humps(q, text, t);
  return found === null ? null : { ranges: rangesOf(found), score: 100 - text.length / 100 };
}
