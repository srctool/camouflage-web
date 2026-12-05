import { LitElement, css, html, nothing } from "lit";
import type { CSSResult, PropertyDeclarations, PropertyValues, TemplateResult } from "lit";
import { applyAria } from "../behavior/aria.ts";
import { camoMatch } from "../behavior/matcher.ts";
import type { CamoMatchRanges } from "../behavior/matcher.ts";
import { CamouflageController } from "../controller.ts";
import { resolveIcon } from "../icons.ts";
import { highlighted } from "../skin/highlight.ts";
import type { CamoMatchKind } from "../skin/types.ts";
import { tokens } from "../theme/shape.ts";
import { themeString } from "../theme/strings.ts";

/** A row of the palette: an action, a file, anything that can be run. */
export interface CamoCommandItem {
  id: string;
  title: string;
  subtitle?: string;
  /** The name of a registered icon. */
  icon?: string;
  /** A shortcut hint, such as "Ctrl+Shift+P". */
  shortcut?: string;
  /** Run after the palette has closed. */
  onSelect?: () => void;
}

/** A group of results. Give `items` and the palette matches and ranks them, or `search` and the source does. */
export interface CamoCommandSource {
  title: string;
  items?: readonly CamoCommandItem[];
  search?: (query: string, signal: AbortSignal) => Promise<readonly CamoCommandItem[]>;
  /** How titles match (`fuzzy`). */
  matchKind?: CamoMatchKind;
  /** The most rows shown (8). */
  limit?: number;
}

/** The detail of `camo-command`. */
export interface CamoCommandDetail {
  id: string;
}

interface Group {
  source: CamoCommandSource;
  loading: boolean;
  rows: { item: CamoCommandItem; ranges: CamoMatchRanges }[];
}

const LIMIT = 8;
const RECENTS = 20;

/**
 * `<camo-command-palette label="Find action"></camo-command-palette>` with `palette.sources = […]; palette.open = true`
 *
 * A popup at the top of the window: one field and the results of its sources, grouped. Up and Down move through every
 * row, Tab and Shift+Tab jump between groups, Enter runs the row (the palette closes first) and Escape closes. With an
 * empty query each source lists what was run recently (`recent`, which the app can persist) before the rest. What opens
 * it (Ctrl+K, a double Shift) is the app's. The field is a combobox that controls a listbox.
 *
 * @tagname camo-command-palette
 * @attr {boolean} open - Whether it is shown.
 * @attr {string} label - The accessible name ("Find action").
 * @attr {string} placeholder - What the empty field says.
 * @fires {CustomEvent<CamoCommandDetail>} camo-command - A row was run.
 * @fires camo-close - It closed.
 */
export class CamoCommandPalette extends LitElement {
  static override properties: PropertyDeclarations = {
    open: { type: Boolean, reflect: true },
    label: { type: String },
    placeholder: { type: String },
    sources: { attribute: false },
    recent: { attribute: false },
    query: { attribute: false },
    groups: { state: true },
    active: { state: true },
  };

  static override styles: CSSResult = css`
    dialog {
      box-sizing: border-box;
      inline-size: min(40rem, calc(100vw - 2rem));
      max-block-size: min(32rem, 80vh);
      margin-block: 10vh auto;
      padding: 0;
      border: 0;
      background: transparent;
      color: var(--camo-color-on-surface);
      overflow: visible;
    }
    dialog::backdrop {
      background: color-mix(in srgb, var(--camo-color-scrim) 32%, transparent);
    }
    .box {
      display: flex;
      flex-direction: column;
      max-block-size: min(32rem, 80vh);
      font: var(--camo-type-body-medium-weight) var(--camo-type-body-medium-size) /
        var(--camo-type-body-medium-line-height) var(--camo-type-body-medium-family);
    }
    input {
      box-sizing: border-box;
      margin: var(--camo-spacing-s);
      padding: var(--camo-spacing-s) var(--camo-spacing-m);
      border: 1px solid var(--camo-color-outline);
      border-radius: var(--camo-shape-medium);
      background: var(--camo-color-surface);
      color: var(--camo-color-on-surface);
      font: inherit;
    }
    input:focus-visible {
      outline: 2px solid var(--camo-color-primary);
      outline-offset: -1px;
    }
    camo-scrollbar {
      flex: 1 1 auto;
      min-block-size: 0;
    }
    .list {
      padding-block-end: var(--camo-spacing-s);
    }
    .head {
      padding: var(--camo-spacing-s) var(--camo-spacing-l) var(--camo-spacing-xs);
      color: var(--camo-color-on-surface-variant);
      font: var(--camo-type-label-large-weight) var(--camo-type-label-large-size) /
        var(--camo-type-label-large-line-height) var(--camo-type-label-large-family);
    }
    [role="option"],
    .note {
      display: flex;
      align-items: center;
      gap: var(--camo-spacing-m);
      min-block-size: 2.25rem;
      padding-inline: var(--camo-spacing-l);
      scroll-margin-block: var(--camo-spacing-s);
    }
    [role="option"] {
      cursor: pointer;
    }
    [role="option"][aria-selected="true"] {
      background: var(--camo-color-secondary-container);
      color: var(--camo-color-on-secondary-container);
    }
    .icon {
      inline-size: 20px;
      block-size: 20px;
      flex: none;
      fill: currentColor;
    }
    .text {
      flex: 1 1 auto;
      min-inline-size: 0;
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
    }
    .sub,
    .shortcut,
    .note {
      color: var(--camo-color-on-surface-variant);
    }
    .sub {
      margin-inline-start: var(--camo-spacing-s);
    }
    [aria-selected="true"] .sub,
    [aria-selected="true"] .shortcut {
      color: inherit;
    }
    @media (forced-colors: active) {
      [role="option"][aria-selected="true"] {
        outline: 2px solid Highlight;
        outline-offset: -2px;
      }
    }
  `;

  declare open: boolean;
  declare label: string | null;
  declare placeholder: string;
  /** Where the results come from; a property, since it is a list. */
  declare sources: readonly CamoCommandSource[];
  /** The ids run recently, the latest first. */
  declare recent: readonly string[];
  /** @ignore What is typed in the field. */
  declare query: string;
  declare protected groups: Group[];
  declare protected active: number;

  readonly #internals: ElementInternals = this.attachInternals();
  readonly #cx: CamouflageController = new CamouflageController(this);
  #searching: AbortController | undefined;

  constructor() {
    super();
    this.open = false;
    this.label = null;
    this.placeholder = "";
    this.sources = [];
    this.recent = [];
    this.query = "";
    this.groups = [];
    this.active = 0;
  }

  get #dialog(): HTMLDialogElement | null {
    return this.renderRoot?.querySelector("dialog") ?? null;
  }

  show(): void {
    this.open = true;
  }

  hide(): void {
    this.#dialog?.close();
  }

  #flat(): Group["rows"] {
    return this.groups.flatMap((g) => g.rows);
  }

  // The rows of a source that has its own list: matched, ranked, and with an empty query the recent ones first.
  #rank(source: CamoCommandSource, items: readonly CamoCommandItem[]): Group["rows"] {
    const query = this.query;
    const found = items.flatMap((item) => {
      const match = camoMatch(query, item.title, source.matchKind ?? "fuzzy");
      return match === null ? [] : [{ item, ranges: match.ranges, score: match.score }];
    });
    if (query === "") {
      const at = (id: string): number => {
        const i = this.recent.indexOf(id);
        return i < 0 ? Number.MAX_SAFE_INTEGER : i;
      };
      found.sort((a, b) => at(a.item.id) - at(b.item.id));
    } else if (source.search === undefined) found.sort((a, b) => b.score - a.score);
    return found.slice(0, source.limit ?? LIMIT);
  }

  // Each query asks every source again; answers to an older query are dropped.
  #search(): void {
    this.#searching?.abort();
    const searching = new AbortController();
    this.#searching = searching;
    const query = this.query;
    this.active = 0;
    this.groups = this.sources.map((source) => ({
      source,
      loading: source.search !== undefined,
      rows: source.search === undefined ? this.#rank(source, source.items ?? []) : [],
    }));
    this.sources.forEach((source, i) => {
      if (source.search === undefined) return;
      const settle = (items: readonly CamoCommandItem[]): void => {
        if (searching.signal.aborted) return;
        // A source's own matching decides what is in; a title it matched another way is shown unmarked.
        const rows = items.slice(0, source.limit ?? LIMIT).map((item) => ({
          item,
          ranges: camoMatch(query, item.title, source.matchKind ?? "fuzzy")?.ranges ?? [],
        }));
        this.groups = this.groups.map((g, at) => (at === i ? { source, loading: false, rows } : g));
      };
      source.search(query, searching.signal).then(settle, () => settle([]));
    });
  }

  #run(item: CamoCommandItem): void {
    this.recent = [item.id, ...this.recent.filter((id) => id !== item.id)].slice(0, RECENTS);
    this.hide();
    // Closed first, so what runs can open something of its own.
    requestAnimationFrame(() => {
      this.dispatchEvent(
        new CustomEvent<CamoCommandDetail>("camo-command", {
          detail: { id: item.id },
          bubbles: true,
          composed: true,
        }),
      );
      item.onSelect?.();
    });
  }

  readonly #onKey = (event: KeyboardEvent): void => {
    const count = this.#flat().length;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (count > 0)
        this.active = (this.active + (event.key === "ArrowDown" ? 1 : -1) + count) % count;
    } else if (event.key === "Tab") {
      event.preventDefault();
      const starts: number[] = [];
      let at = 0;
      for (const group of this.groups) {
        if (group.rows.length > 0) starts.push(at);
        at += group.rows.length;
      }
      if (starts.length === 0) return;
      const current = starts.findLastIndex((s) => s <= this.active);
      const step = event.shiftKey ? -1 : 1;
      this.active = starts[(current + step + starts.length) % starts.length]!;
    } else if (event.key === "Enter") {
      event.preventDefault();
      const row = this.#flat()[this.active];
      if (row !== undefined) this.#run(row.item);
    } else if (event.key === "Escape") {
      // A search field would clear itself first; here Escape closes.
      event.preventDefault();
      this.hide();
    }
  };

  readonly #onClose = (): void => {
    this.#searching?.abort();
    this.open = false;
    this.dispatchEvent(new Event("camo-close", { bubbles: true, composed: true }));
  };

  // A press on the backdrop is on the dialog itself.
  readonly #onBackdrop = (event: Event): void => {
    if (event.target === this.#dialog) this.hide();
  };

  override willUpdate(changed: PropertyValues<this>): void {
    applyAria(this, this.#internals, { role: "generic" });
    if (changed.has("open") && this.open) {
      this.query = "";
      this.#search();
    } else if (this.open && (changed.has("query") || changed.has("sources"))) this.#search();
  }

  override updated(changed: PropertyValues<this>): void {
    const dialog = this.#dialog;
    if (dialog === null) return;
    if (changed.has("open")) {
      if (this.open && !dialog.open) {
        dialog.showModal();
        dialog.querySelector("input")?.focus();
      } else if (!this.open && dialog.open) dialog.close();
    }
    this.renderRoot.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#searching?.abort();
  }

  // A word the app's theme may change (`components.commandPalette`).
  #say(field: string, fallback: string): string {
    return themeString(this, "commandPalette", field, fallback);
  }

  #body(): TemplateResult {
    let index = 0;
    const total = this.#flat().length;
    const settled = this.groups.every((g) => !g.loading);
    return html`<div class="box">
      <input
        type="text"
        role="combobox"
        aria-expanded="true"
        aria-controls="list"
        aria-autocomplete="list"
        aria-activedescendant=${total > 0 ? `row-${this.active}` : nothing}
        aria-label=${this.label ?? "Search"}
        placeholder=${this.placeholder || this.#say("placeholder", "Type to search")}
        autocomplete="off"
        spellcheck="false"
        .value=${this.query}
        @input=${(e: Event): void => void (this.query = (e.target as HTMLInputElement).value)}
        @keydown=${this.#onKey}
      />
      <camo-scrollbar embedded>
        <div class="list" id="list" role="listbox" aria-label=${this.label ?? "Results"}>
          ${this.groups.map((group) =>
            group.rows.length === 0 && !group.loading
              ? nothing
              : html`<div role="group" aria-label=${group.source.title}>
                  <div class="head" aria-hidden="true">${group.source.title}</div>
                  ${group.loading ? html`<div class="note">${this.#say("loading", "Loading…")}</div>` : nothing}
                  ${group.rows.map(({ item, ranges }) => {
                    const at = index++;
                    const icon = item.icon === undefined ? null : resolveIcon(item.icon);
                    return html`<div
                      id="row-${at}"
                      role="option"
                      aria-selected=${at === this.active ? "true" : "false"}
                      aria-posinset=${at + 1}
                      aria-setsize=${total}
                      data-id=${item.id}
                      @pointermove=${(): void => void (this.active = at)}
                      @click=${(): void => this.#run(item)}
                    >
                      ${
                        icon === null
                          ? nothing
                          : html`<svg class="icon" viewBox=${icon.viewBox} aria-hidden="true">
                              <path d=${/d="([^"]+)"/.exec(icon.svg)?.[1] ?? ""}></path>
                            </svg>`
                      }
                      <span class="text"
                        >${highlighted(item.title, ranges)}${
                          item.subtitle === undefined
                            ? nothing
                            : html`<span class="sub">${item.subtitle}</span>`
                        }</span
                      >
                      ${
                        item.shortcut === undefined
                          ? nothing
                          : html`<span class="shortcut">${item.shortcut}</span>`
                      }
                    </div>`;
                  })}
                </div>`,
          )}
        </div>
        <div class="note" role="status">${total === 0 && settled ? this.#say("noResults", "No results") : ""}</div>
      </camo-scrollbar>
    </div>`;
  }

  override render(): TemplateResult {
    const skin = this.#cx.skin;
    const body =
      !this.open || skin === undefined
        ? nothing
        : skin.surfaceTreatment.decorate({
            child: this.#body(),
            color: tokens.colors.surfaceContainerHigh,
            shape: tokens.shapes.large,
            elevation: tokens.elevation.level3,
            block: true,
            theme: tokens,
          });
    return html`<dialog
      aria-label=${this.label ?? this.#say("label", "Command palette")}
      @close=${this.#onClose}
      @click=${this.#onBackdrop}
    >
      ${body}
    </dialog>`;
  }
}
