// The dock layout's state as plain data and pure rules (base CamoDockLayout note): where each tool window is, which
// are open, each edge's size and the maximized one. `left` and `right` mean start and end, so they mirror.

import type { CamoDockEdge } from "../skin/types.ts";

export type { CamoDockEdge } from "../skin/types.ts";

/** What to persist. Sizes are shares of the layout. */
export interface CamoDockSnapshot {
  edges: Record<string, CamoDockEdge>;
  open: string[];
  sizes: Record<CamoDockEdge, number>;
  maximized: string | null;
  /** How windows stacked on one edge share it: relative weights by name. A stack with a window missing here shares equally. */
  weights?: Record<string, number>;
}

export const DOCK_SIZES: Record<CamoDockEdge, number> = { left: 0.22, right: 0.22, bottom: 0.3 };
export const DOCK_MIN = 0.1;
export const DOCK_MAX = 0.6;
/** The least a window keeps when a divider between stacked windows moves, in pixels. */
export const DOCK_WINDOW_MIN = 48;

export function emptyDock(): CamoDockSnapshot {
  return { edges: {}, open: [], sizes: { ...DOCK_SIZES }, maximized: null, weights: {} };
}

export function dockOpen(state: CamoDockSnapshot, name: string, open: boolean): CamoDockSnapshot {
  const without = state.open.filter((n) => n !== name);
  return {
    ...state,
    open: open ? [...without, name] : without,
    maximized: !open && state.maximized === name ? null : state.maximized,
  };
}

export function dockMove(
  state: CamoDockSnapshot,
  name: string,
  edge: CamoDockEdge,
): CamoDockSnapshot {
  // A window that changes edge joins another stack, so its share there starts over.
  const { [name]: _, ...weights } = state.weights ?? {};
  void _;
  return { ...state, edges: { ...state.edges, [name]: edge }, weights };
}

export function dockSize(
  state: CamoDockSnapshot,
  edge: CamoDockEdge,
  share: number,
): CamoDockSnapshot {
  const next = Math.min(Math.max(share, DOCK_MIN), DOCK_MAX);
  return { ...state, sizes: { ...state.sizes, [edge]: next } };
}

/**
 * Moves the divider after the `index`-th window of a stack by `delta` pixels. `sizes` are the windows' current sizes in
 * pixels, in order; the result gives every one of them its measured share, so the stack keeps what the user sees.
 */
export function dockDivide(
  state: CamoDockSnapshot,
  stack: readonly { name: string; size: number }[],
  index: number,
  delta: number,
): CamoDockSnapshot {
  const a = stack[index];
  const b = stack[index + 1];
  if (a === undefined || b === undefined) return state;
  const both = a.size + b.size;
  const least = Math.min(DOCK_WINDOW_MIN, both / 2);
  const first = Math.min(Math.max(a.size + delta, least), both - least);
  const weights = { ...state.weights };
  for (const { name, size } of stack) weights[name] = size;
  weights[a.name] = first;
  weights[b.name] = both - first;
  return { ...state, weights };
}

/** The `flex-grow` of each window of a stack: its weight, or all equal when any is missing. */
export function dockGrow(state: CamoDockSnapshot, names: readonly string[]): number[] {
  const weights = state.weights ?? {};
  return names.every((n) => weights[n] !== undefined && weights[n]! > 0)
    ? names.map((n) => weights[n]!)
    : names.map(() => 1);
}
