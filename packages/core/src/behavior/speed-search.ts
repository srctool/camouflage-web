// Type to search in a focused collection: the typed text, the keys that change it and the overlay that shows it and
// announces the number of matches (base CamoSpeedSearch note).
import { html } from "lit";
import type { ReactiveControllerHost, TemplateResult } from "lit";

import type { CamoSpeedSearchMode } from "../skin/types.ts";
import { themeString } from "../theme/strings.ts";

export type { CamoSpeedSearchMode } from "../skin/types.ts";

/** The detail of `camo-search-change`. */
export interface CamoSearchChangeDetail {
  query: string;
}

/** The mode an attribute asks for: absent is off, empty is `filter`. */
export function speedModeOf(value: string | null): CamoSpeedSearchMode | null {
  return value === null ? null : value === "jump" ? "jump" : "filter";
}

export class SpeedSearch {
  query = "";
  readonly #host: ReactiveControllerHost & HTMLElement;

  constructor(host: ReactiveControllerHost & HTMLElement) {
    this.#host = host;
  }

  set(query: string): void {
    if (query === this.query) return;
    this.query = query;
    this.#host.requestUpdate();
    this.#host.dispatchEvent(
      new CustomEvent<CamoSearchChangeDetail>("camo-search-change", {
        detail: { query },
        bubbles: true,
        composed: true,
      }),
    );
  }

  /** Takes a key that edits the search; true when it did. Space starts nothing: it keeps its own meaning. */
  key(event: KeyboardEvent): boolean {
    if (event.ctrlKey || event.metaKey || event.altKey) return false;
    // A text field inside the collection keeps its keys.
    const from = event.composedPath()[0] as HTMLElement;
    if (from.matches?.('input:not([type="checkbox"]), textarea, [contenteditable]')) return false;
    if (event.key === "Escape" && this.query !== "") this.set("");
    else if (event.key === "Backspace" && this.query !== "") this.set(this.query.slice(0, -1));
    else if (event.key.length === 1 && !(event.key === " " && this.query === ""))
      this.set(this.query + event.key);
    else return false;
    event.preventDefault();
    event.stopPropagation();
    return true;
  }

  /** The overlay. Always rendered, so a screen reader hears it change. */
  overlay(matches: number): TemplateResult {
    const active = this.query !== "";
    const word = (field: string, fallback: string): string =>
      themeString(this.#host, "speedSearch", field, fallback, { count: matches });
    const count =
      matches === 0
        ? word("noMatches", "No matches")
        : matches === 1
          ? word("oneMatch", "1 match")
          : word("matches", "{count} matches");
    const style = active
      ? "position: absolute; inset-block-start: 4px; inset-inline-start: 4px; z-index: 2; display: flex; gap: var(--camo-spacing-s); padding: var(--camo-spacing-xs) var(--camo-spacing-s); border: 1px solid var(--camo-color-outline-variant); border-radius: var(--camo-shape-small); background: var(--camo-color-surface-container-high); color: var(--camo-color-on-surface); font: var(--camo-type-label-large-weight) var(--camo-type-label-large-size) / var(--camo-type-label-large-line-height) var(--camo-type-label-large-family); pointer-events: none"
      : "position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%)";
    return html`<div part="speed-search" role="status" style=${style}>
      ${active ? html`<span>${this.query}</span> <span>${count}</span>` : ""}
    </div>`;
  }
}
