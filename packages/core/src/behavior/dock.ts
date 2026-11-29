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
}

export const DOCK_SIZES: Record<CamoDockEdge, number> = { left: 0.22, right: 0.22, bottom: 0.3 };
export const DOCK_MIN = 0.1;
export const DOCK_MAX = 0.6;

export function emptyDock(): CamoDockSnapshot {
  return { edges: {}, open: [], sizes: { ...DOCK_SIZES }, maximized: null };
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
  return { ...state, edges: { ...state.edges, [name]: edge } };
}

export function dockSize(
  state: CamoDockSnapshot,
  edge: CamoDockEdge,
  share: number,
): CamoDockSnapshot {
  const next = Math.min(Math.max(share, DOCK_MIN), DOCK_MAX);
  return { ...state, sizes: { ...state.sizes, [edge]: next } };
}
