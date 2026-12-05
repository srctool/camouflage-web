import type { CamoSpeedSearchMode } from "../skin/types.ts";
import { LitElement, css, html, isServer, nothing } from "lit";
import type { CSSResult, PropertyDeclarations, PropertyValues, TemplateResult } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { applyAria } from "../behavior/aria.ts";
import type { CamoBeforeChangeDetail } from "../behavior/control.ts";
import {
  COLUMN_STEP,
  hideColumn,
  moveColumn,
  resizeColumn,
  showColumn,
  visibleColumns,
} from "../behavior/columns.ts";
import type { CamoColumnState } from "../behavior/columns.ts";
import { deepActive, onContextRequest, pointAnchor } from "../behavior/context.ts";
import type { CamoMenu } from "./menu.ts";
import { camoMatch } from "../behavior/matcher.ts";
import type { CamoMatchRanges } from "../behavior/matcher.ts";
import { SpeedSearch, speedModeOf } from "../behavior/speed-search.ts";
import { highlighted } from "../skin/highlight.ts";
import { CamouflageController } from "../controller.ts";
import { cssBlock } from "../style.ts";
import { tokens } from "../theme/shape.ts";
import { themeString } from "../theme/strings.ts";

const SLOTS = { empty: "empty", footer: "footer" } as const;

/** A column of a `camo-data-table`. */
export interface TableColumn<Row = Record<string, unknown>> {
  /** Names the column; the default cell shows `row[key]`. */
  key: string;
  header: string;
  /** A CSS length (`"120px"`, `"20%"`); absent columns share what the others leave. */
  width?: string;
  align?: "start" | "center" | "end";
  sortable?: boolean;
  /** What a cell shows: text or a template. The default is `row[key]` as text. */
  cell?: (row: Row) => unknown;
  /** With `column-controls`: the least width in pixels (48), and what the user may not do with the column. */
  minWidth?: number;
  resizable?: boolean;
  hideable?: boolean;
  reorderable?: boolean;
}

/** The sort the table shows: the app sorts the rows. */
export interface TableSort {
  columnKey: string;
  ascending: boolean;
}

/** The detail of `camo-sort-change`. */
export type CamoSortChangeDetail = TableSort;

/** The detail of `camo-row-click`. */
export interface CamoRowClickDetail<Row = unknown> {
  row: Row;
  key: string;
}

/**
 * `<camo-data-table caption="Orders" selectable>` with `table.columns = […]; table.rows = […]`
 *
 * A table of records. Set `columns` (`{ key, header, width, align, sortable, cell }`), `rows` and, if the key is not `id`,
 * `rowKey` (a field name or a function). It is a grid: a caption, column headers (a sortable one is a button announcing
 * "Name, sorted ascending"), rows with their index and selection. Sorting is the app's: a click on a sortable header fires
 * `camo-sort-change` (a new column sorts ascending, the sorted one flips) and the table shows the arrow for `sort`. With
 * `selectable`, a checkbox column selects rows (and all of them), the `selection` property is a `Set` of keys, and a change
 * asks first with the cancelable `camo-before-change`, then fires `change`. One Tab stop into the body; Up, Down, Home and End
 * move between rows, Space toggles selection and Enter or a click fires `camo-row-click` (cancel it to keep a click from
 * selecting). The header sticks while the rows scroll: give the table a height. All rows are drawn; for very long data page
 * it with `camo-pagination`. With `column-controls` the user arranges the columns: drag a header's end edge to resize
 * (double-click fits the content), drag a header to reorder, and a right-click (or Shift+F10) on a header hides columns.
 * On a focused header Left and Right move between headers, Alt+Left and Alt+Right move the column and Ctrl+Left and
 * Ctrl+Right resize it. The arrangement is the `columnState` property, which the app can persist.
 *
 * @tagname camo-data-table
 * @attr {"filter"|"jump"} speed-search - Typing on a row searches the columns' text: `filter` (or empty) hides rows with
 *   no match, `jump` moves to them. Up and Down go between matches and Escape clears.
 * @fires {CustomEvent<CamoSearchChangeDetail>} camo-search-change - The searched text changed.
 * @slot empty - Shown in the body when there are no rows.
 * @slot footer - Under the table: a pagination.
 * @attr {string} caption - Names the table for screen readers (required).
 * @attr {boolean} selectable - A checkbox column selects rows (the contract's non-null `selection`).
 * @attr {boolean} loading - Shows a progress circle, and the table is busy.
 * @attr {boolean} column-controls - The user can resize, reorder and hide columns.
 * @fires {CustomEvent<CamoColumnState>} camo-columns-change - The user arranged the columns.
 * @fires {CustomEvent<CamoSortChangeDetail>} camo-sort-change - A sortable header was pressed.
 * @fires {CustomEvent<CamoBeforeChangeDetail>} camo-before-change - Cancelable, before the selection changes.
 * @fires change - The selection changed; read `selection`.
 * @fires {CustomEvent<CamoRowClickDetail>} camo-row-click - A row was clicked or Enter pressed on it; cancelable.
 */
export class CamoDataTable extends LitElement {
  static override properties: PropertyDeclarations = {
    caption: { type: String },
    selectable: { type: Boolean, reflect: true },
    loading: { type: Boolean, reflect: true },
    columns: { attribute: false },
    rows: { attribute: false },
    rowKey: { attribute: false },
    sort: { attribute: false },
    selection: { attribute: false },
    speedSearch: { type: String, attribute: "speed-search" },
    columnControls: { type: Boolean, attribute: "column-controls", reflect: true },
    columnState: { attribute: false },
    drop: { state: true },
    chosen: { state: true },
  };

  static override styles: CSSResult = css`
    th[data-key] {
      position: relative;
    }
    .sticky th[data-key] {
      position: sticky;
    }
    th[data-key]:focus-visible {
      outline: 2px solid var(--camo-color-primary);
      outline-offset: -2px;
    }
    .resize {
      position: absolute;
      inset-block: 0;
      inset-inline-end: 0;
      inline-size: 8px;
      cursor: col-resize;
      touch-action: none;
    }
    .resize:hover,
    .resize[data-active] {
      box-shadow: inset -2px 0 var(--camo-color-primary);
    }
    th[data-drop] {
      background: color-mix(in srgb, var(--camo-color-primary) 16%, var(--dt-head));
    }
  `;

  /** The user can resize, reorder and hide columns. */
  declare columnControls: boolean;
  /** The arrangement: the app may set it and persist it. */
  declare columnState: CamoColumnState;
  declare protected drop: string | null;
  declare protected chosen: string | null;
  #head = 0;
  #moved = false;

  /** `filter` (or empty) or `jump`: typing on a row searches the text of the columns. */
  declare speedSearch: CamoSpeedSearchMode | "" | null;
  readonly #search = new SpeedSearch(this);
  #hits = new Map<number, Map<string, CamoMatchRanges>>();

  declare caption: string;
  declare selectable: boolean;
  declare loading: boolean;
  /** The columns, in order; a property, since it is a list. */
  declare columns: readonly TableColumn[];
  /** The records; a property, since it is a list. */
  declare rows: readonly unknown[];
  /** A field name or a function giving each row's key; `id` by default. */
  declare rowKey: string | ((row: never) => string);
  /** The sorted column and direction, shown as an arrow; sorting the rows is the app's. */
  declare sort: TableSort | null;
  /** The keys of the selected rows. */
  declare selection: Iterable<string>;

  readonly #internals: ElementInternals = this.attachInternals();
  readonly #cx: CamouflageController = new CamouflageController(this);
  #active = 0;

  constructor() {
    super();
    this.caption = "";
    this.selectable = false;
    this.loading = false;
    this.columns = [];
    this.rows = [];
    this.rowKey = "id";
    this.sort = null;
    this.selection = new Set();
    this.speedSearch = null;
    this.columnControls = false;
    this.columnState = {};
    this.drop = null;
    this.chosen = null;
    this.addEventListener("click", this.#onClick);
    this.addEventListener("keydown", this.#onKey);
    this.addEventListener("focusin", this.#onFocusIn);
    if (isServer) return;
    onContextRequest(this, (x, y, path) => {
      const key = this.#headOf(path);
      if (!this.columnControls || key === null) return false;
      void this.#openMenu(key, pointAnchor(x, y, deepActive()));
      return true;
    });
  }

  /** The columns drawn: all of them, or as the user arranged them. */
  #columns(): readonly TableColumn[] {
    return this.columnControls ? visibleColumns(this.columns, this.columnState) : this.columns;
  }

  #headOf(path: EventTarget[]): string | null {
    const head = path.find((n) => n instanceof HTMLElement && n.tagName === "TH") as
      HTMLElement | undefined;
    return head?.dataset["key"] ?? null;
  }

  #heads(): HTMLElement[] {
    return [...(this.renderRoot?.querySelectorAll<HTMLElement>("th[data-key]") ?? [])];
  }

  #arrange(next: CamoColumnState): void {
    if (next === this.columnState) return;
    this.columnState = next;
    this.dispatchEvent(
      new CustomEvent<CamoColumnState>("camo-columns-change", {
        detail: next,
        bubbles: true,
        composed: true,
      }),
    );
  }

  #column(key: string): TableColumn | undefined {
    return this.columns.find((c) => c.key === key);
  }

  #resize(key: string, width: number): void {
    const column = this.#column(key);
    if (column !== undefined && column.resizable !== false)
      this.#arrange(resizeColumn(this.columnState, column, width));
  }

  // The widest content of the rows drawn, header included.
  #fit(key: string): void {
    const at = this.#heads().findIndex((h) => h.dataset["key"] === key);
    const place = at + (this.selectable ? 1 : 0);
    const range = document.createRange();
    let widest = 0;
    for (const row of this.renderRoot.querySelectorAll("tr")) {
      const cell = row.children[place];
      if (cell === undefined) continue;
      range.selectNodeContents(cell.querySelector(".sortable") ?? cell);
      const style = getComputedStyle(cell);
      widest = Math.max(
        widest,
        range.getBoundingClientRect().width +
          Number.parseFloat(style.paddingLeft) +
          Number.parseFloat(style.paddingRight),
      );
    }
    this.#resize(key, Math.ceil(widest) + 1);
  }

  async #openMenu(key: string, anchor: HTMLElement): Promise<void> {
    const menu = this.renderRoot.querySelector<CamoMenu>("camo-menu");
    if (menu === null) return;
    if (menu.open) {
      menu.hide();
      await menu.updateComplete;
    }
    this.chosen = key;
    await this.updateComplete;
    menu.anchorElement = anchor;
    await menu.show("first");
  }

  // A press on a header's end edge resizes; elsewhere on it, a drag reorders.
  readonly #onHeadPointer = (event: PointerEvent): void => {
    const path = event.composedPath() as Element[];
    const key = this.#headOf(path);
    this.#moved = false;
    if (!this.columnControls || key === null || event.button !== 0) return;
    const head = this.#heads().find((h) => h.dataset["key"] === key)!;
    const resizing = path.some((n) => n instanceof Element && n.classList.contains("resize"));
    const column = this.#column(key)!;
    if (!resizing && (column.reorderable === false || event.pointerType === "touch")) return;
    const start = event.clientX;
    const width = head.getBoundingClientRect().width;
    const direction = getComputedStyle(this).direction === "rtl" ? -1 : 1;
    if (resizing) event.preventDefault();
    const over = (x: number): string | null =>
      this.#heads().find((h) => {
        const box = h.getBoundingClientRect();
        return x >= box.left && x < box.right;
      })?.dataset["key"] ?? null;
    const move = (e: PointerEvent): void => {
      if (resizing) {
        this.#moved = true;
        this.#resize(key, width + (e.clientX - start) * direction);
      } else if (this.#moved || Math.abs(e.clientX - start) >= 6) {
        this.#moved = true;
        this.drop = over(e.clientX);
      }
    };
    const end = (e: PointerEvent): void => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      const target = this.drop;
      this.drop = null;
      if (!resizing && e.type === "pointerup" && target !== null && target !== key) {
        const to = this.#columns().findIndex((c) => c.key === target);
        this.#arrange(moveColumn(this.columns, this.columnState, key, to));
      }
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
  };

  readonly #onHeadDouble = (event: Event): void => {
    const path = event.composedPath() as Element[];
    const key = this.#headOf(path);
    if (key !== null && path.some((n) => n instanceof Element && n.classList.contains("resize")))
      this.#fit(key);
  };

  /** A key on a focused header, with `column-controls`; true when it was one of ours. */
  #onHeadKey(event: KeyboardEvent): boolean {
    const from = event.composedPath()[0] as HTMLElement;
    const key = from.tagName === "TH" ? from.dataset["key"] : undefined;
    if (!this.columnControls || key === undefined) return false;
    const heads = this.#heads();
    const at = heads.indexOf(from);
    if (event.key === "Enter" || event.key === " ") {
      from.querySelector<HTMLElement>(".sortable")?.click();
    } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      const rtl = getComputedStyle(this).direction === "rtl";
      const step = (event.key === "ArrowRight") !== rtl ? 1 : -1;
      if (event.ctrlKey || event.metaKey)
        this.#resize(key, from.getBoundingClientRect().width + step * COLUMN_STEP);
      else if (event.altKey) {
        if (this.#column(key)?.reorderable !== false)
          this.#arrange(moveColumn(this.columns, this.columnState, key, at + step));
        this.#refocus(key);
      } else this.#refocus(heads[at + step]?.dataset["key"] ?? key);
    } else if (event.key === "ArrowDown") {
      this.#rowEls()[Math.min(this.#active, this.#rowEls().length - 1)]?.focus();
    } else return false;
    event.preventDefault();
    return true;
  }

  #refocus(key: string): void {
    this.#head = Math.max(
      this.#columns().findIndex((c) => c.key === key),
      0,
    );
    this.requestUpdate();
    void this.updateComplete.then(() =>
      this.#heads()
        .find((h) => h.dataset["key"] === key)
        ?.focus(),
    );
  }

  #columnMenu(): TemplateResult {
    const key = this.chosen ?? "";
    const hidden = new Set(this.columnState.hidden ?? []);
    const shown = this.#columns().length;
    const say = (field: string, fallback: string): string =>
      themeString(this, "dataTable", field, fallback);
    const at = this.#columns().findIndex((c) => c.key === key);
    const movable = this.#column(key)?.reorderable !== false;
    return html`<camo-menu style="display: contents" .manual=${true}>
      <camo-menu-item
        text=${say("moveEarlier", "Move earlier")}
        ?disabled=${!movable || at <= 0}
        @click=${(): void => this.#arrange(moveColumn(this.columns, this.columnState, key, at - 1))}
      ></camo-menu-item>
      <camo-menu-item
        text=${say("moveLater", "Move later")}
        ?disabled=${!movable || at < 0 || at >= shown - 1}
        @click=${(): void => this.#arrange(moveColumn(this.columns, this.columnState, key, at + 1))}
      ></camo-menu-item>
      <camo-menu-item
        text=${say("hideColumn", "Hide column")}
        ?disabled=${shown <= 1 || this.#column(key)?.hideable === false}
        @click=${(): void => this.#arrange(hideColumn(this.columns, this.columnState, key))}
      ></camo-menu-item>
      <camo-menu-submenu text=${say("columns", "Columns")}>
        ${this.columns.map(
          (c) => html`<camo-menu-item
            text=${c.header}
            checkable
            .checked=${!hidden.has(c.key)}
            ?disabled=${c.hideable === false || (shown <= 1 && !hidden.has(c.key))}
            @click=${(): void =>
              this.#arrange(
                hidden.has(c.key)
                  ? showColumn(this.columnState, c.key)
                  : hideColumn(this.columns, this.columnState, c.key),
              )}
          ></camo-menu-item>`,
        )}
      </camo-menu-submenu>
      <camo-menu-item
        text=${say("resetWidths", "Reset widths")}
        @click=${(): void => this.#arrange({ ...this.columnState, widths: {} })}
      ></camo-menu-item>
    </camo-menu>`;
  }

  #key(row: unknown, index: number): string {
    const k = this.rowKey;
    const value =
      typeof k === "function"
        ? (k as (row: unknown) => string)(row)
        : (row as Record<string, unknown>)[k];
    return value === undefined || value === null ? String(index) : String(value);
  }

  /** The selected keys as a set: the property takes a `Set` or any list of keys (JSON, an attribute binding). */
  #sel(): ReadonlySet<string> {
    return this.selection instanceof Set ? this.selection : new Set(this.selection);
  }

  #rowEls(): HTMLElement[] {
    return [...(this.renderRoot?.querySelectorAll<HTMLElement>("tbody tr") ?? [])];
  }

  /** Asks to change the selection; false when the app cancelled it. */
  #select(next: Set<string>): void {
    const proceed = this.dispatchEvent(
      new CustomEvent<CamoBeforeChangeDetail<ReadonlySet<string>>>("camo-before-change", {
        detail: { value: next },
        bubbles: true,
        composed: true,
        cancelable: true,
      }),
    );
    if (!proceed) return;
    this.selection = next;
    this.dispatchEvent(new Event("change", { bubbles: true }));
  }

  #toggle(key: string): void {
    const next = new Set(this.#sel());
    if (next.has(key)) next.delete(key);
    else next.add(key);
    this.#select(next);
  }

  #toggleAll(): void {
    const keys = this.rows.map((row, i) => this.#key(row, i));
    const all = keys.length > 0 && keys.every((k) => this.#sel().has(k));
    this.#select(all ? new Set() : new Set(keys));
  }

  readonly #onClick = (event: Event): void => {
    // The release of a resize or a reorder is not a click.
    if (this.#moved) {
      this.#moved = false;
      return;
    }
    const path = event.composedPath() as HTMLElement[];
    const part = path.find((n) => n instanceof HTMLElement && n.dataset?.["part"] !== undefined);
    const row = path.find(
      (n) => n instanceof HTMLElement && n.tagName === "TR" && n.dataset["key"] !== undefined,
    );
    switch (part?.dataset["part"]) {
      case "sort": {
        const columnKey = part.dataset["key"] ?? "";
        const ascending = this.sort?.columnKey === columnKey ? !this.sort.ascending : true;
        this.dispatchEvent(
          new CustomEvent<CamoSortChangeDetail>("camo-sort-change", {
            detail: { columnKey, ascending },
            bubbles: true,
            composed: true,
          }),
        );
        return;
      }
      case "select-all":
        this.#toggleAll();
        return;
      case "select":
        if (row !== undefined) this.#toggle(row.dataset["key"] ?? "");
        return;
    }
    if (row !== undefined) this.#rowClick(row);
  };

  /** A click on a row (or Enter): the app hears it, and unless it cancels the event a selectable table toggles the row. */
  #rowClick(row: HTMLElement): void {
    const key = row.dataset["key"] ?? "";
    const index = Number(row.dataset["index"]);
    const proceed = this.dispatchEvent(
      new CustomEvent<CamoRowClickDetail>("camo-row-click", {
        detail: { row: this.rows[index], key },
        bubbles: true,
        composed: true,
        cancelable: true,
      }),
    );
    if (proceed && this.selectable) this.#toggle(key);
  }

  readonly #onFocusIn = (event: FocusEvent): void => {
    const row = (event.composedPath() as HTMLElement[]).find(
      (n) => n instanceof HTMLElement && n.tagName === "TR" && n.dataset["key"] !== undefined,
    );
    if (row !== undefined) this.#active = Number(row.dataset["index"]);
  };

  /** The rows shown, each with its place in `rows`; a filtering search hides those with no match. */
  #shown(): { row: unknown; index: number }[] {
    const all = this.rows.map((row, index) => ({ row, index }));
    this.#hits = new Map();
    const query = this.#search.query;
    const mode = speedModeOf(this.speedSearch);
    if (query === "" || mode === null) return all;
    for (const { row, index } of all) {
      for (const column of this.#columns()) {
        const value = this.#cell(column, row);
        if (typeof value !== "string" && typeof value !== "number") continue;
        const match = camoMatch(query, String(value));
        if (match === null) continue;
        const cells = this.#hits.get(index) ?? new Map<string, CamoMatchRanges>();
        this.#hits.set(index, cells.set(column.key, match.ranges));
      }
    }
    return mode === "jump" ? all : all.filter(({ index }) => this.#hits.has(index));
  }

  async #onSearch(event: KeyboardEvent, rows: HTMLElement[], at: number): Promise<void> {
    const index = Number(rows[at]!.dataset["index"]);
    if (!this.#search.key(event)) return;
    this.performUpdate();
    await this.updateComplete;
    const after = this.#rowEls();
    const places = after.map((r) => Number(r.dataset["index"]));
    const hit = after.findIndex((_, i) => places[i]! >= index && this.#hits.has(places[i]!));
    const first = after.findIndex((_, i) => this.#hits.has(places[i]!));
    const next = hit >= 0 ? hit : first >= 0 ? first : Math.max(places.indexOf(index), 0);
    // With nothing left the header keeps the keys, so Backspace still works.
    if (after.length === 0) this.renderRoot.querySelector<HTMLElement>("table")?.focus();
    else after[next]?.focus();
  }

  readonly #onKey = (event: KeyboardEvent): void => {
    if (this.#onHeadKey(event)) return;
    const rows = this.#rowEls();
    const at = rows.findIndex((r) => r === (event.composedPath()[0] as HTMLElement));
    const onTable = (event.composedPath()[0] as HTMLElement).tagName === "TABLE";
    if (onTable && speedModeOf(this.speedSearch) !== null) {
      this.#search.key(event);
      return;
    }
    if (at < 0) return; // a key on a header button or a checkbox is theirs
    if (speedModeOf(this.speedSearch) !== null) {
      const searching = this.#search.query !== "";
      if (searching && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
        event.preventDefault();
        const step = event.key === "ArrowDown" ? 1 : -1;
        for (let i = at + step; i >= 0 && i < rows.length; i += step)
          if (this.#hits.has(Number(rows[i]!.dataset["index"]))) return rows[i]!.focus();
        return;
      }
      if (event.key === "Escape" || event.key === "Backspace" || event.key.length === 1) {
        if (!(event.key === " " && !searching) && !event.ctrlKey && !event.metaKey) {
          void this.#onSearch(event, rows, at);
          return;
        }
      }
    }
    let next: number;
    switch (event.key) {
      case "ArrowDown":
        next = Math.min(at + 1, rows.length - 1);
        break;
      case "ArrowUp":
        next = Math.max(at - 1, 0);
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = rows.length - 1;
        break;
      case " ":
        if (this.selectable) {
          event.preventDefault();
          this.#toggle(rows[at]!.dataset["key"] ?? "");
        }
        return;
      case "Enter":
        event.preventDefault();
        this.#rowClick(rows[at]!);
        return;
      default:
        return;
    }
    event.preventDefault();
    rows[next]?.focus();
  };

  override willUpdate(changed: PropertyValues<this>): void {
    void changed;
    applyAria(this, this.#internals, {
      role: "generic",
      busy: this.loading,
    });
  }

  override updated(): void {
    if (this.columnControls) {
      const heads = this.#heads();
      heads.forEach((head, i) => {
        head.setAttribute("tabindex", i === Math.min(this.#head, heads.length - 1) ? "0" : "-1");
        head.querySelector(".sortable")?.setAttribute("tabindex", "-1");
      });
    }
    // One row is in the tab order: the one that had focus, or the first.
    const rows = this.#rowEls();
    rows.forEach((row, i) =>
      row.setAttribute("tabindex", i === Math.min(this.#active, rows.length - 1) ? "0" : "-1"),
    );
  }

  #cell(column: TableColumn, row: unknown): unknown {
    if (column.cell !== undefined) return column.cell(row as Record<string, unknown>);
    const value = (row as Record<string, unknown>)[column.key];
    return value === undefined || value === null ? "" : String(value);
  }

  #table(sortIcon: TemplateResult): TemplateResult {
    const shown = this.#shown();
    const keys = this.rows.map((row, i) => this.#key(row, i));
    const selectedCount = keys.filter((k) => this.#sel().has(k)).length;
    const all = keys.length > 0 && selectedCount === keys.length;
    const some = selectedCount > 0 && !all;
    const columns = this.#columns();
    const controls = this.columnControls;
    const width = (c: TableColumn): string => {
      const set = controls ? this.columnState.widths?.[c.key] : undefined;
      return set !== undefined ? `${set}px` : (c.width ?? "");
    };
    return html`<table
      role="grid"
      aria-label=${this.caption === "" ? nothing : this.caption}
      aria-rowcount=${shown.length + 1}
      tabindex=${speedModeOf(this.speedSearch) !== null && shown.length === 0 ? "0" : nothing}
      aria-colcount=${columns.length + (this.selectable ? 1 : 0)}
      aria-multiselectable=${this.selectable ? "true" : nothing}
      aria-busy=${this.loading ? "true" : nothing}
    >
      <caption>
        ${this.caption}
      </caption>
      <colgroup>
        ${this.selectable ? html`<col style="width: 48px" />` : nothing}
        ${columns.map((c) => html`<col style=${width(c) === "" ? "" : `width: ${width(c)}`} />`)}
      </colgroup>
      <thead
        @pointerdown=${this.#onHeadPointer}
        @dblclick=${this.#onHeadDouble}
      >
        <tr>
          ${
            this.selectable
              ? html`<th class="select" scope="col">
                  <input
                    type="checkbox"
                    data-part="select-all"
                    aria-label="Select all rows"
                    .checked=${all}
                    .indeterminate=${some}
                  />
                </th>`
              : nothing
          }
          ${columns.map((c) => {
            const sorted = this.sort?.columnKey === c.key ? this.sort : null;
            return html`<th
              scope="col"
              data-key=${controls ? c.key : nothing}
              data-drop=${this.drop === c.key ? "true" : nothing}
              aria-keyshortcuts=${controls ? "Shift+F10 Alt+ArrowLeft Alt+ArrowRight Control+ArrowLeft Control+ArrowRight" : nothing}
              class=${c.align ?? "start"}
              aria-sort=${sorted === null ? (c.sortable ? "none" : nothing) : sorted.ascending ? "ascending" : "descending"}
            >
              ${
                c.sortable === true
                  ? html`<button class="sortable" type="button" data-part="sort" data-key=${c.key}>
                      ${c.header}${sortIcon}
                    </button>`
                  : c.header
              }${controls && c.resizable !== false ? html`<span class="resize" aria-hidden="true"></span>` : nothing}
            </th>`;
          })}
        </tr>
      </thead>
      <tbody>
        ${repeat(
          shown,
          ({ row, index }) => this.#key(row, index),
          ({ row, index: i }, place) => {
            const key = this.#key(row, i);
            const selected = this.#sel().has(key);
            return html`<tr
              data-key=${key}
              data-index=${i}
              aria-rowindex=${place + 2}
              aria-selected=${this.selectable ? (selected ? "true" : "false") : nothing}
              tabindex="-1"
            >
              ${
                this.selectable
                  ? html`<td class="select">
                      <input
                        type="checkbox"
                        data-part="select"
                        aria-label="Select row"
                        .checked=${selected}
                      />
                    </td>`
                  : nothing
              }
              ${columns.map((c) => {
                const value = this.#cell(c, row);
                const ranges = this.#hits.get(i)?.get(c.key);
                return html`<td class=${c.align ?? "start"}>
                  ${ranges === undefined ? value : highlighted(String(value), ranges)}
                </td>`;
              })}
            </tr>`;
          },
        )}
      </tbody>
    </table>`;
  }

  override render(): TemplateResult {
    const skin = this.#cx.skin;
    if (skin === undefined) return html`${this.#table(html``)}`;
    const renderer = skin.dataTable;
    const style = renderer.defaults(tokens);
    const search = speedModeOf(this.speedSearch) === null;
    const sortIcon = html`<svg viewBox=${style.sortIcon.viewBox} aria-hidden="true"><path d=${/d="([^"]+)"/.exec(style.sortIcon.svg)?.[1] ?? ""}></path></svg>`;
    return html`${cssBlock(renderer.styles, search ? "" : ":host { position: relative; }")}${renderer.render(
      {
        state: {
          columnCount: this.#columns().length,
          rowCount: this.rows.length,
          selectable: this.selectable,
          loading: this.loading,
          empty: this.rows.length === 0,
          caption: this.caption,
        },
        slots: SLOTS,
        theme: tokens,
        style,
        skin,
        nodes: {
          table: html`<camo-scrollbar embedded orientation="both">${this.#table(sortIcon)}</camo-scrollbar>`,
          loading: html`<camo-progress-circle label="Loading"></camo-progress-circle>`,
        },
      },
    )}${search ? nothing : this.#search.overlay(this.#hits.size)}${
      this.columnControls ? this.#columnMenu() : nothing
    }`;
  }
}
