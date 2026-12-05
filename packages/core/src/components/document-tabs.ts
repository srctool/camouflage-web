import { LitElement, css, html, isServer, nothing } from "lit";
import type { CSSResult, PropertyDeclarations, PropertyValues, TemplateResult } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { attachActivation } from "../behavior/activation.ts";
import { applyAria } from "../behavior/aria.ts";
import { deepActive, onContextRequest, pointAnchor } from "../behavior/context.ts";
import type { CamoBeforeChangeDetail } from "../behavior/control.ts";
import { arrangeDocuments, moveDocument } from "../behavior/document-order.ts";
import { PressController } from "../behavior/press.ts";
import { RovingTabindexController } from "../behavior/roving.ts";
import { CamouflageController } from "../controller.ts";
import { resolveIcon } from "../icons.ts";
import type { Appearance, TabState } from "../skin/types.ts";
import { cssBlock } from "../style.ts";
import { tokens } from "../theme/shape.ts";
import { themeString } from "../theme/strings.ts";
import type { CamoMenu } from "./menu.ts";

/** An open document. */
export interface CamoDocument {
  id: string;
  title: string;
  /** The name of a registered icon. */
  icon?: string;
  /** Shows a dot until the pointer is on the tab, and says "modified". */
  modified?: boolean;
  /** `false` for a tab that cannot be closed. */
  closable?: boolean;
}

/** An entry of a document tab's context menu, as the app builds it. */
export interface CamoDocumentAction {
  text: string;
  onSelect: () => void;
  disabled?: boolean;
}

/** What to persist: the tabs' order and which are pinned. */
export interface CamoDocumentTabsSnapshot {
  order: string[];
  pinned: string[];
}

/** The detail of `camo-document-close`. */
export interface CamoDocumentCloseDetail {
  id: string;
}

const SLOTS = { badge: "badge", content: "" } as const;
const PICK = "camo-document-pick";
const CLOSE_PATH =
  "M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z";
const MORE_PATH = "M16.59 8.59 12 13.17 7.41 8.59 6 10l6 6 6-6z";
const glyph = (path: string): TemplateResult =>
  html`<svg viewBox="0 0 24 24" aria-hidden="true"><path d=${path}></path></svg>`;

/**
 * One tab of a `camo-document-tabs`, drawn by the skin's tab renderer. The bar creates it.
 *
 * @tagname camo-document-tab
 * @slot - What follows the title.
 * @attr {string} value - The document's id.
 * @attr {string} label - The title.
 * @attr {string} icon - The name of a registered icon.
 */
export class CamoDocumentTab extends LitElement {
  static override properties: PropertyDeclarations = {
    value: { type: String, reflect: true },
    label: { type: String },
    icon: { type: String },
    described: { attribute: false },
    selected: { type: Boolean, reflect: true },
    appearance: { type: String, attribute: false },
    position: { attribute: false },
  };

  static override styles: CSSResult = css``;

  declare value: string;
  declare label: string;
  declare icon: string | null;
  /** @ignore The accessible name: the title, with "modified" or "pinned". */
  declare described: string;
  declare selected: boolean;
  /** @ignore Set by the component around it. */
  declare appearance: Appearance | null;
  /** @ignore Set by the component around it. */
  declare position: { index: number; size: number } | null;

  readonly #internals: ElementInternals = this.attachInternals();
  readonly #cx: CamouflageController = new CamouflageController(this);
  readonly #press: PressController = new PressController(this, () => false);

  constructor() {
    super();
    this.value = "";
    this.label = "";
    this.icon = null;
    this.described = "";
    this.selected = false;
    this.appearance = null;
    this.position = null;
    this.addEventListener("click", () =>
      this.dispatchEvent(new CustomEvent(PICK, { bubbles: true, composed: true })),
    );
    attachActivation(this, () => false);
    void this.#press;
  }

  override willUpdate(changed: PropertyValues<this>): void {
    void changed;
    applyAria(this, this.#internals, {
      role: "tab",
      label: this.described === "" ? this.label : this.described,
      selected: this.selected,
      ...(this.position === null ? {} : { position: this.position }),
    });
  }

  override render(): TemplateResult {
    const skin = this.#cx.skin;
    if (skin === undefined) return html`${this.label}<slot></slot>`;
    const renderer = skin.tab;
    const style = renderer.defaults(tokens);
    const state: TabState = {
      selected: this.selected,
      disabled: false,
      label: this.label,
      icon: this.icon === null ? null : resolveIcon(this.icon),
      scrollable: true,
      appearance: this.appearance || style.defaultAppearance,
      indicated: false,
    };
    return html`${cssBlock(renderer.styles)}${renderer.render({
      state,
      slots: SLOTS,
      theme: tokens,
      style,
      skin,
    })}`;
  }
}

/**
 * `<camo-document-tabs label="Open files" value="a"></camo-document-tabs>` with `tabs.documents = [{ id: "a", title: "a.ts" }]`
 *
 * Tabs for open documents, as an editor has them: each can be closed (its button, a middle click or Delete), reordered by
 * dragging or with Alt+Left and Alt+Right, and pinned (`pinned`, at the start). A modified document shows a dot where its
 * close button is. When they do not fit, the row scrolls and a button lists every document. The app owns the documents:
 * closing only asks (`camo-document-close`), and it chooses what is selected next. `actions` builds a tab's context menu.
 * It is a tablist, as `camo-tabs` is; label the content from your layout.
 *
 * @tagname camo-document-tabs
 * @attr {string} value - The selected document's id.
 * @attr {string} label - Names the tab list.
 * @attr {"solid"|"soft"|"raised"|"outline"|"ghost"|"link"} appearance - How the skin draws the tabs.
 * @fires {CustomEvent<CamoBeforeChangeDetail>} camo-before-change - Cancelable, before the selection changes.
 * @fires change - Another document was picked; read `value`.
 * @fires {CustomEvent<CamoDocumentCloseDetail>} camo-document-close - A tab asks to be closed.
 * @fires {CustomEvent<CamoDocumentTabsSnapshot>} camo-order-change - The user reordered the tabs.
 */
export class CamoDocumentTabs extends LitElement {
  static override properties: PropertyDeclarations = {
    value: { type: String },
    label: { type: String },
    appearance: { type: String },
    documents: { attribute: false },
    order: { attribute: false },
    pinned: { attribute: false },
    actions: { attribute: false },
    overflowing: { state: true },
    entries: { state: true },
    listing: { state: true },
  };

  static override styles: CSSResult = css`
    :host {
      display: flex;
      align-items: stretch;
      min-inline-size: 0;
      border-block-end: 1px solid var(--camo-color-outline-variant);
    }
    .row {
      display: flex;
      flex: 1 1 auto;
      min-inline-size: 0;
      overflow-x: auto;
      scrollbar-width: none;
    }
    .row::-webkit-scrollbar {
      display: none;
    }
    .doc {
      display: flex;
      flex: none;
      position: relative;
    }
    camo-document-tab::part(label) {
      max-inline-size: 12rem;
    }
    camo-document-tab:focus-visible {
      outline: 2px solid var(--camo-color-primary);
      outline-offset: -2px;
    }
    .room {
      inline-size: 20px;
      flex: none;
    }
    .close,
    .more {
      all: unset;
      box-sizing: border-box;
      display: grid;
      place-items: center;
      cursor: pointer;
      color: var(--camo-color-on-surface-variant);
      border-radius: var(--camo-shape-small);
    }
    .close {
      position: absolute;
      inset-inline-end: 6px;
      inset-block: 0;
      margin-block: auto;
      inline-size: 24px;
      block-size: 24px;
      opacity: 0;
    }
    .doc:hover .close,
    .doc[data-selected] .close,
    .doc[data-modified] .close {
      opacity: 1;
    }
    @media (pointer: coarse) {
      .close {
        opacity: 1;
      }
    }
    .close:hover,
    .more:hover {
      background: color-mix(in srgb, currentColor 12%, transparent);
    }
    .close svg {
      inline-size: 16px;
      block-size: 16px;
      fill: currentColor;
    }
    .dot {
      inline-size: 8px;
      block-size: 8px;
      border-radius: 50%;
      background: currentColor;
    }
    .doc[data-modified] .close svg,
    .doc[data-modified]:hover .dot {
      display: none;
    }
    .doc[data-modified]:hover .close svg {
      display: block;
    }
    .doc[data-dragging] {
      opacity: 0.6;
    }
    .more {
      flex: none;
      align-self: center;
      inline-size: 32px;
      block-size: 32px;
    }
    .more:focus-visible {
      outline: 2px solid var(--camo-color-primary);
      outline-offset: -2px;
    }
    .more svg {
      inline-size: 20px;
      block-size: 20px;
      fill: currentColor;
    }
  `;

  declare value: string;
  declare label: string | null;
  declare appearance: Appearance | null;
  /** The open documents; a property, since it is a list. */
  declare documents: readonly CamoDocument[];
  /** The ids in the order shown; documents it does not name follow. */
  declare order: readonly string[];
  /** The ids of the pinned tabs, which stay at the start. */
  declare pinned: Iterable<string>;
  /** The context menu of a document's tab. */
  declare actions: ((document: CamoDocument) => CamoDocumentAction[]) | null;
  declare protected overflowing: boolean;
  declare protected entries: CamoDocumentAction[];
  declare protected listing: boolean;

  readonly #internals: ElementInternals = this.attachInternals();
  readonly #roving: RovingTabindexController;
  #observer: ResizeObserver | undefined;
  #dragging: string | null = null;
  #dragged = false;

  constructor() {
    super();
    this.value = "";
    this.label = null;
    this.appearance = null;
    this.documents = [];
    this.order = [];
    this.pinned = new Set();
    this.actions = null;
    this.overflowing = false;
    this.entries = [];
    this.listing = false;
    this.#roving = new RovingTabindexController(this, {
      items: () => this.#tabs(),
      orientation: "horizontal",
      wrap: true,
    });
    this.addEventListener(PICK, (event) => {
      event.stopPropagation();
      this.#select((event.composedPath()[0] as CamoDocumentTab).value);
    });
    if (isServer) return;
    onContextRequest(this, (x, y, path) => {
      const document_ = this.#documentAt(path);
      if (document_ === undefined) return false;
      const entries = [...(this.actions?.(document_) ?? []), ...this.#builtIn(document_)];
      if (entries.length === 0) return false;
      void this.#openMenu(entries, pointAnchor(x, y, deepActive()));
      return true;
    });
  }

  #pinnedSet(): ReadonlySet<string> {
    return this.pinned instanceof Set ? this.pinned : new Set(this.pinned);
  }

  // A word the app's theme may change (`components.documentTabs`).
  #say(field: string, fallback: string): string {
    return themeString(this, "documentTabs", field, fallback);
  }

  // What every tab's menu offers after the app's own entries, without the app asking: the actions the pointer has as a button, a drag and a middle click,
  // reachable by the Menu key and by assistive technology.
  #builtIn(d: CamoDocument): CamoDocumentAction[] {
    const shown = this.#arranged().map((x) => x.id);
    const pinned = this.#pinnedSet();
    const group = shown.filter((id) => pinned.has(id) === pinned.has(d.id));
    const at = group.indexOf(d.id);
    const first = shown.indexOf(group[0]!);
    const entries: CamoDocumentAction[] = [];
    if (d.closable !== false && !pinned.has(d.id))
      entries.push({ text: this.#say("close", "Close"), onSelect: () => this.requestClose(d.id) });
    entries.push(
      pinned.has(d.id)
        ? { text: this.#say("unpin", "Unpin"), onSelect: () => this.unpin(d.id) }
        : { text: this.#say("pin", "Pin"), onSelect: () => this.pin(d.id) },
      {
        text: this.#say("moveEarlier", "Move earlier"),
        disabled: at <= 0,
        onSelect: () => this.move(d.id, first + at - 1),
      },
      {
        text: this.#say("moveLater", "Move later"),
        disabled: at >= group.length - 1,
        onSelect: () => this.move(d.id, first + at + 1),
      },
    );
    return entries;
  }

  #arranged(): CamoDocument[] {
    const byId = new Map(this.documents.map((d) => [d.id, d]));
    return arrangeDocuments([...byId.keys()], this.order, this.#pinnedSet()).map((id) =>
      byId.get(id)!,
    );
  }

  #tabs(): CamoDocumentTab[] {
    return [...(this.renderRoot?.querySelectorAll<CamoDocumentTab>("camo-document-tab") ?? [])];
  }

  #documentAt(path: EventTarget[]): CamoDocument | undefined {
    const tab = path.find((n) => n instanceof Element && n.classList.contains("doc")) as
      HTMLElement | undefined;
    return this.documents.find((d) => d.id === tab?.dataset["id"]);
  }

  #select(id: string): void {
    if (id === this.value) return;
    const proceed = this.dispatchEvent(
      new CustomEvent<CamoBeforeChangeDetail<string>>("camo-before-change", {
        detail: { value: id },
        bubbles: true,
        composed: true,
        cancelable: true,
      }),
    );
    if (!proceed) return;
    this.value = id;
    this.dispatchEvent(new Event("change", { bubbles: true }));
  }

  /** Asks the app to close a document. */
  requestClose(id: string): void {
    if (this.documents.find((d) => d.id === id)?.closable === false) return;
    this.dispatchEvent(
      new CustomEvent<CamoDocumentCloseDetail>("camo-document-close", {
        detail: { id },
        bubbles: true,
        composed: true,
      }),
    );
  }

  /** Puts a document at place `to`, within the pinned tabs or the others. */
  move(id: string, to: number): void {
    const shown = this.#arranged().map((d) => d.id);
    const next = moveDocument(shown, id, to, this.#pinnedSet());
    if (next.join("\n") === shown.join("\n")) return;
    this.order = next;
    this.dispatchEvent(
      new CustomEvent<CamoDocumentTabsSnapshot>("camo-order-change", {
        detail: this.snapshot(),
        bubbles: true,
        composed: true,
      }),
    );
  }

  pin(id: string): void {
    this.pinned = new Set([...this.#pinnedSet(), id]);
  }

  unpin(id: string): void {
    this.pinned = new Set([...this.#pinnedSet()].filter((p) => p !== id));
  }

  /** The order and the pinned documents, as plain data to persist. */
  snapshot(): CamoDocumentTabsSnapshot {
    return { order: this.#arranged().map((d) => d.id), pinned: [...this.#pinnedSet()] };
  }

  async #openMenu(entries: CamoDocumentAction[], anchor: HTMLElement): Promise<void> {
    const menu = this.renderRoot.querySelector<CamoMenu>("camo-menu");
    if (menu === null) return;
    if (menu.open) {
      menu.hide();
      await menu.updateComplete;
    }
    this.entries = entries;
    await this.updateComplete;
    menu.anchorElement = anchor;
    await menu.show("first");
  }

  // Every document, the selected one first.
  #list(anchor: HTMLElement): void {
    const shown = this.#arranged();
    const first = shown.filter((d) => d.id === this.value);
    void this.#openMenu(
      [...first, ...shown.filter((d) => d.id !== this.value)].map((d) => ({
        text: d.title,
        onSelect: () => {
          this.#select(d.id);
          void this.updateComplete.then(() =>
            this.#tabs()
              .find((t) => t.value === d.id)
              ?.focus(),
          );
        },
      })),
      anchor,
    );
  }

  // Before the roving keys, which would take Alt+arrows as plain arrows.
  readonly #onRowKey = (event: KeyboardEvent): void => {
    const tab = event.target as CamoDocumentTab;
    if (tab.localName !== "camo-document-tab") return;
    const shown = this.#arranged().map((d) => d.id);
    const at = shown.indexOf(tab.value);
    if (event.key === "Delete") {
      event.preventDefault();
      this.requestClose(tab.value);
      return;
    }
    if (!event.altKey || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
    event.preventDefault();
    event.stopPropagation();
    const rtl = getComputedStyle(this).direction === "rtl";
    // The tab moves the way the arrow points.
    this.move(tab.value, at + ((event.key === "ArrowRight") !== rtl ? 1 : -1));
    void this.updateComplete.then(() =>
      this.#tabs()
        .find((t) => t.value === tab.value)
        ?.focus(),
    );
  };

  readonly #onKeyUp = (event: KeyboardEvent): void => {
    // Arrowing selects, as in `camo-tabs`.
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key) || event.altKey) return;
    const tab = this.renderRoot.querySelector<CamoDocumentTab>("camo-document-tab:focus");
    if (tab !== null) this.#select(tab.value);
  };

  readonly #onPointerDown = (event: PointerEvent): void => {
    this.#dragged = false;
    const document_ = this.#documentAt(event.composedPath());
    if (event.button === 1) event.preventDefault(); // no autoscroll on a middle press
    if (event.button !== 0 || document_ === undefined || event.pointerType === "touch") return;
    if (event.composedPath().some((n) => n instanceof Element && n.classList.contains("close")))
      return;
    const start = event.clientX;
    const row = this.renderRoot.querySelector<HTMLElement>(".row")!;
    const move = (e: PointerEvent): void => {
      if (this.#dragging === null) {
        if (Math.abs(e.clientX - start) < 6) return;
        this.#dragging = document_.id;
        this.#dragged = true;
        this.requestUpdate();
      }
      const box = row.getBoundingClientRect();
      // The row scrolls while the pointer is near an edge.
      if (e.clientX < box.left + 24) row.scrollLeft -= 12;
      else if (e.clientX > box.right - 24) row.scrollLeft += 12;
      const rtl = getComputedStyle(this).direction === "rtl";
      const others = [...row.querySelectorAll<HTMLElement>(".doc")].filter(
        (d) => d.dataset["id"] !== document_.id,
      );
      const before = others.filter((d) => {
        const b = d.getBoundingClientRect();
        const middle = b.left + b.width / 2;
        return rtl ? e.clientX < middle : e.clientX > middle;
      }).length;
      this.move(document_.id, before);
    };
    const end = (): void => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      if (this.#dragging !== null) {
        this.#dragging = null;
        this.requestUpdate();
      }
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
  };

  // A drag's release is not a pick.
  readonly #onClickCapture = {
    handleEvent: (event: Event): void => {
      if (!this.#dragged) return;
      this.#dragged = false;
      event.stopPropagation();
    },
    capture: true,
  };

  readonly #onAux = (event: MouseEvent): void => {
    const document_ = this.#documentAt(event.composedPath());
    if (event.button !== 1 || document_ === undefined) return;
    event.preventDefault();
    this.requestClose(document_.id);
  };

  readonly #onWheel = (event: WheelEvent): void => {
    const row = event.currentTarget as HTMLElement;
    if (row.scrollWidth <= row.clientWidth || Math.abs(event.deltaX) > Math.abs(event.deltaY))
      return;
    event.preventDefault();
    row.scrollLeft += getComputedStyle(this).direction === "rtl" ? -event.deltaY : event.deltaY;
  };

  #measure(): void {
    const row = this.renderRoot.querySelector<HTMLElement>(".row");
    if (row === null) return;
    // With the button shown the row is narrower: measure against the whole.
    const spare = this.overflowing ? 32 : 0;
    this.overflowing = row.scrollWidth > row.clientWidth + spare + 1;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    if (isServer || typeof ResizeObserver === "undefined") return;
    this.#observer = new ResizeObserver(() => this.#measure());
    this.#observer.observe(this);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#observer?.disconnect();
  }

  override willUpdate(changed: PropertyValues<this>): void {
    void changed;
    applyAria(this, this.#internals, { role: "generic" });
  }

  override updated(changed: PropertyValues<this>): void {
    const tabs = this.#tabs();
    const at = tabs.findIndex((t) => t.value === this.value);
    this.#roving.setActive(Math.max(at, 0));
    if (changed.has("value") || changed.has("documents")) {
      void tabs[at]?.updateComplete.then(() => {
        tabs[at]?.scrollIntoView({ block: "nearest", inline: "nearest" });
        this.#measure();
      });
    }
  }

  override render(): TemplateResult {
    const documents = this.#arranged();
    const pinned = this.#pinnedSet();
    return html`<div
        class="row"
        part="row"
        role="tablist"
        aria-label=${this.label ?? nothing}
        @keydown=${this.#onRowKey}
        @keyup=${this.#onKeyUp}
        @pointerdown=${this.#onPointerDown}
        @click=${this.#onClickCapture}
        @auxclick=${this.#onAux}
        @wheel=${this.#onWheel}
      >
        ${repeat(
          documents,
          (d) => d.id,
          (d, index) => {
            const closable = d.closable !== false && !pinned.has(d.id);
            const words = [
              d.title,
              d.modified === true ? this.#say("modified", "modified") : "",
              pinned.has(d.id) ? this.#say("pinned", "pinned") : "",
            ].filter((w) => w !== "");
            return html`<div
              class="doc"
              role="presentation"
              data-id=${d.id}
              ?data-selected=${d.id === this.value}
              ?data-modified=${d.modified === true}
              ?data-dragging=${this.#dragging === d.id}
            >
              <camo-document-tab
                role="tab"
                aria-label=${words.join(", ")}
                aria-selected=${d.id === this.value ? "true" : "false"}
                aria-posinset=${index + 1}
                aria-setsize=${documents.length}
                .value=${d.id}
                title=${d.title}
                value=${d.id}
                label=${d.title}
                icon=${d.icon ?? nothing}
                .described=${words.join(", ")}
                .selected=${d.id === this.value}
                .appearance=${this.appearance}
                .position=${{ index: index + 1, size: documents.length }}
                tabindex=${d.id === this.value ? "0" : "-1"}
                aria-keyshortcuts="${closable ? "Delete " : ""}Alt+ArrowLeft Alt+ArrowRight"
                >${closable || d.modified === true ? html`<span class="room"></span>` : nothing}</camo-document-tab
              >
              ${
                closable || d.modified === true
                  ? html`<span
                    class="close"
                    part="close"
                    aria-hidden="true"
                    @click=${(): void => this.requestClose(d.id)}
                    >${d.modified === true ? html`<span class="dot"></span>` : nothing}${glyph(CLOSE_PATH)}</span
                  >`
                  : nothing
              }
            </div>`;
          },
        )}
      </div>
      ${
        this.overflowing
          ? html`<button
            class="more"
            part="more"
            type="button"
            aria-label=${this.#say("allDocuments", "All documents")}
            aria-haspopup="menu"
            @click=${(e: Event): void => this.#list(e.currentTarget as HTMLElement)}
          >
            ${glyph(MORE_PATH)}
          </button>`
          : nothing
      }
      <camo-menu style="display: contents" .manual=${true}>
        ${this.entries.map(
          (entry) => html`<camo-menu-item
            text=${entry.text}
            ?disabled=${entry.disabled === true}
            @click=${entry.onSelect}
          ></camo-menu-item>`,
        )}
      </camo-menu>`;
  }
}
