// A data table's columns the user arranges: widths, order and which are hidden. The state is plain data the app owns
// and can persist; these are the pure rules.
import { arrangeDocuments, moveDocument } from "./document-order.ts";

/** What the user arranged. Widths are CSS pixels; a column with none keeps its flexible width. */
export interface CamoColumnState {
  order?: readonly string[];
  widths?: Readonly<Record<string, number>>;
  hidden?: readonly string[];
}

interface Column {
  key: string;
  minWidth?: number;
  hideable?: boolean;
}

const NONE: ReadonlySet<string> = new Set();
export const MIN_COLUMN = 48;
/** What Ctrl+Left and Ctrl+Right change a width by. */
export const COLUMN_STEP = 16;

/** The columns in the user's order, without the hidden ones. */
export function visibleColumns<C extends Column>(
  columns: readonly C[],
  state: CamoColumnState,
): C[] {
  const byKey = new Map(columns.map((c) => [c.key, c]));
  const hidden = new Set(state.hidden ?? []);
  return arrangeDocuments([...byKey.keys()], state.order ?? [], NONE)
    .filter((key) => !hidden.has(key))
    .map((key) => byKey.get(key)!);
}

export function resizeColumn(
  state: CamoColumnState,
  column: Column,
  width: number,
): CamoColumnState {
  const next = Math.round(Math.max(width, column.minWidth ?? MIN_COLUMN));
  return { ...state, widths: { ...state.widths, [column.key]: next } };
}

/** `key` at place `to` among the visible columns; hidden ones keep their places around them. */
export function moveColumn(
  columns: readonly Column[],
  state: CamoColumnState,
  key: string,
  to: number,
): CamoColumnState {
  const all = arrangeDocuments(
    columns.map((c) => c.key),
    state.order ?? [],
    NONE,
  );
  const shown = visibleColumns(columns, state).map((c) => c.key);
  const target = shown[Math.min(Math.max(to, 0), shown.length - 1)];
  if (target === undefined || target === key) return state;
  return { ...state, order: moveDocument(all, key, all.indexOf(target), NONE) };
}

/** Hides a column, unless it is the last one showing. */
export function hideColumn(
  columns: readonly Column[],
  state: CamoColumnState,
  key: string,
): CamoColumnState {
  const shown = visibleColumns(columns, state);
  if (shown.length <= 1 || shown.find((c) => c.key === key)?.hideable === false) return state;
  return { ...state, hidden: [...(state.hidden ?? []), key] };
}

export function showColumn(state: CamoColumnState, key: string): CamoColumnState {
  return { ...state, hidden: (state.hidden ?? []).filter((k) => k !== key) };
}
