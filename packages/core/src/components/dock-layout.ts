import { LitElement, css, html, isServer, nothing } from "lit";
import type { CSSResult, PropertyDeclarations, PropertyValues, TemplateResult } from "lit";
import { applyAria } from "../behavior/aria.ts";
import {
  DOCK_MAX,
  DOCK_MIN,
  dockDivide,
  dockGrow,
  dockMove,
  dockOpen,
  dockSize,
  emptyDock,
} from "../behavior/dock.ts";
import type { CamoDockEdge, CamoDockSnapshot } from "../behavior/dock.ts";
import { CamouflageController } from "../controller.ts";
import { resolveIcon } from "../icons.ts";
import { cssBlock } from "../style.ts";
import { tokens } from "../theme/shape.ts";

const EDGES: readonly CamoDockEdge[] = ["left", "right", "bottom"];
const ACTION = "camo-tool-action";
const CHANGED = "camo-tool-changed";
const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"]), camo-button, camo-text-field, camo-tree, camo-data-table';
const STEP = 0.02;

type ToolAction = { action: "hide" | "maximize" | "move"; edge?: CamoDockEdge };

const BUTTONS = css`
  button {
    all: unset;
    box-sizing: border-box;
    display: grid;
    place-items: center;
    min-inline-size: 28px;
    block-size: 28px;
    cursor: pointer;
    border-radius: var(--camo-shape-small);
  }
  button:hover {
    background: color-mix(in srgb, currentColor 10%, transparent);
  }
  button:focus-visible {
    outline: 2px solid var(--camo-color-primary);
    outline-offset: -2px;
  }
  svg {
    inline-size: 16px;
    block-size: 16px;
    fill: currentColor;
  }
`;

const glyph = (path: string): TemplateResult =>
  html`<svg viewBox="0 0 24 24" aria-hidden="true"><path d=${path}></path></svg>`;
const MORE =
  "M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z";
const HIDE = "M19 13H5v-2h14v2z";
const MAXIMIZE = "M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z";

/**
 * `<camo-tool-window name="files" heading="Files" icon="folder" edge="left">…</camo-tool-window>`
 *
 * One panel of a `camo-dock-layout`: a header (the title, hide, maximize and a menu to move it to another edge) over its
 * content. Its place and whether it is shown are the layout's.
 *
 * @tagname camo-tool-window
 * @slot - The panel's content.
 * @attr {string} name - Names it in the layout's state.
 * @attr {string} heading - The title, and the name of its button on the edge.
 * @attr {string} icon - The name of a registered icon for that button.
 * @attr {"left"|"right"|"bottom"} edge - Where it starts.
 */
export class CamoToolWindow extends LitElement {
  static override properties: PropertyDeclarations = {
    name: { type: String },
    heading: { type: String },
    icon: { type: String },
    edge: { type: String },
    maximized: { type: Boolean, attribute: false },
  };

  static override styles: CSSResult[] = [
    BUTTONS,
    css`
      :host {
        display: flex;
        flex-direction: column;
        flex: 1 1 0;
        min-block-size: 0;
        min-inline-size: 0;
        container-type: inline-size;
        color: var(--camo-color-on-surface);
        background: var(--camo-color-surface);
      }
      .head {
        display: flex;
        align-items: center;
        gap: var(--camo-spacing-xxs);
        padding-inline: var(--camo-spacing-m) var(--camo-spacing-xs);
        min-block-size: 2rem;
        border-block-end: 1px solid var(--camo-color-outline-variant);
        font: var(--camo-type-title-small-weight) var(--camo-type-title-small-size) /
          var(--camo-type-title-small-line-height) var(--camo-type-title-small-family);
      }
      h2 {
        all: unset;
        flex: 1 1 auto;
        overflow: hidden;
        white-space: nowrap;
        text-overflow: ellipsis;
      }
      .body {
        flex: 1 1 auto;
        min-block-size: 0;
        overflow: auto;
      }
      /* Squeezed, the title and the menu stay: the menu has the rest. */
      @container (max-width: 150px) {
        .wide {
          display: none;
        }
      }
    `,
  ];

  declare name: string;
  declare heading: string;
  declare icon: string | null;
  declare edge: CamoDockEdge;
  /** @ignore Set by the component around it. */
  declare maximized: boolean;

  readonly #internals: ElementInternals = this.attachInternals();

  constructor() {
    super();
    this.name = "";
    this.heading = "";
    this.icon = null;
    this.edge = "left";
    this.maximized = false;
  }

  #act(detail: ToolAction): void {
    this.dispatchEvent(new CustomEvent<ToolAction>(ACTION, { detail, bubbles: true }));
  }

  override willUpdate(changed: PropertyValues<this>): void {
    void changed;
    applyAria(this, this.#internals, {
      role: "group",
      label: this.heading === "" ? null : this.heading,
    });
    // The layout has a slot for each window by its name, so moving one never moves it in the document.
    if (this.name !== "") this.setAttribute("slot", `tool-${this.name}`);
  }

  override updated(): void {
    this.dispatchEvent(new CustomEvent(CHANGED, { bubbles: true }));
  }

  override render(): TemplateResult {
    const max = this.maximized ? "Restore" : "Maximize";
    return html`<div class="head" part="header">
        <h2>${this.heading}</h2>
        <button class="wide" type="button" aria-label=${max} @click=${(): void => this.#act({ action: "maximize" })}>
          ${glyph(MAXIMIZE)}
        </button>
        <button class="wide" type="button" aria-label="Hide" @click=${(): void => this.#act({ action: "hide" })}>
          ${glyph(HIDE)}
        </button>
        <camo-menu>
          <button slot="anchor" type="button" aria-label="Options">${glyph(MORE)}</button>
          ${EDGES.map(
            (edge) => html`<camo-menu-item
              text="Move to ${edge}"
              @click=${(): void => this.#act({ action: "move", edge })}
            ></camo-menu-item>`,
          )}
          <camo-menu-item text=${max} @click=${(): void => this.#act({ action: "maximize" })}></camo-menu-item>
          <camo-menu-item text="Hide" @click=${(): void => this.#act({ action: "hide" })}></camo-menu-item>
        </camo-menu>
      </div>
      <div class="body" part="body"><slot></slot></div>`;
  }
}

/**
 * `<camo-dock-layout><camo-tool-window name="files" heading="Files" edge="left">…</camo-tool-window><main>…</main></camo-dock-layout>`
 *
 * Tool windows around a center, as an IDE has them. Each edge with windows has a stripe of buttons that show and hide
 * them; an edge's open windows share its dock, whose divider resizes it (drag, or arrows on the focused divider), and a
 * divider between two stacked windows moves the line between them. A
 * window can move to another edge or be maximized. Escape inside a window returns focus to the center, and
 * `focusWindow(name)` is for the app's shortcuts. `left` and `right` are the start and end edges. The arrangement is
 * `snapshot()`, which the app persists and gives back with `apply()`. Windows appear once scripting runs.
 *
 * @tagname camo-dock-layout
 * @slot - The center.
 * @fires {CustomEvent<CamoDockSnapshot>} camo-dock-change - The arrangement changed.
 */
export class CamoDockLayout extends LitElement {
  static override properties: PropertyDeclarations = {
    state: { state: true },
    windows: { state: true },
  };

  static override styles: CSSResult[] = [
    BUTTONS,
    css`
      :host {
        display: flex;
        block-size: 100%;
        min-block-size: 0;
        overflow: hidden;
      }
      .middle,
      .row {
        display: flex;
        flex: 1 1 auto;
        min-inline-size: 0;
        min-block-size: 0;
      }
      .middle {
        flex-direction: column;
      }
      .center {
        flex: 1 1 0;
        min-inline-size: 0;
        min-block-size: 0;
        overflow: auto;
      }
      .dock {
        display: flex;
        flex-direction: column;
        flex: none;
        min-inline-size: 0;
        min-block-size: 0;
        overflow: hidden;
      }
      .dock.bottom {
        flex-direction: row;
      }
      .dock.max {
        flex: 1 1 auto;
      }
      .stripe {
        display: flex;
        flex: none;
        flex-direction: column;
        gap: var(--camo-spacing-xxs);
        padding: var(--camo-spacing-xxs);
        color: var(--camo-color-on-surface-variant);
        background: var(--camo-color-surface-container);
      }
      .stripe.bottom {
        flex-direction: row;
      }
      .stripe button {
        padding-inline: var(--camo-spacing-xxs);
        font: var(--camo-type-label-small-weight) var(--camo-type-label-small-size) /
          var(--camo-type-label-small-line-height) var(--camo-type-label-small-family);
      }
      /* With no icon the title itself is the button, running along a side stripe. */
      .stripe:not(.bottom) .word {
        writing-mode: vertical-rl;
        padding-block: var(--camo-spacing-xs);
      }
      .stripe:not(.bottom) button {
        block-size: auto;
        min-block-size: 28px;
      }
      .stripe button[aria-pressed="true"] {
        background: var(--camo-color-secondary-container);
        color: var(--camo-color-on-secondary-container);
      }
      .divider {
        position: relative;
        flex: none;
        inline-size: 4px;
        cursor: col-resize;
        touch-action: none;
        --camo-split-row: 1;
      }
      .divider.across {
        inline-size: auto;
        block-size: 4px;
        cursor: row-resize;
        --camo-split-row: 0;
      }
      .divider:focus-visible {
        outline: 2px solid var(--camo-color-primary);
      }
    `,
  ];

  declare protected state: CamoDockSnapshot;
  declare protected windows: CamoToolWindow[];

  readonly #internals: ElementInternals = this.attachInternals();
  readonly #cx: CamouflageController = new CamouflageController(this);
  #dragging: CamoDockEdge | null = null;

  constructor() {
    super();
    this.state = emptyDock();
    this.windows = [];
    if (isServer) return;
    this.addEventListener(CHANGED, (event) => {
      event.stopPropagation();
      this.#read();
    });
    this.addEventListener(ACTION, (event) => {
      event.stopPropagation();
      const name = (event.target as CamoToolWindow).name;
      const { action, edge } = (event as CustomEvent<ToolAction>).detail;
      if (action === "hide") this.close(name);
      else if (action === "move") this.move(name, edge!);
      else if (this.state.maximized === name) this.restore();
      else this.maximize(name);
    });
    this.addEventListener("keydown", (event) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (!event.composedPath().some((n) => n instanceof CamoToolWindow)) return;
      event.preventDefault();
      this.#focusCenter();
    });
  }

  // The windows are the element children; one not in the state yet starts at its own edge, closed unless it says `open`.
  #read(): void {
    const windows = [...this.children].filter(
      (c): c is CamoToolWindow => c instanceof CamoToolWindow,
    );
    const fresh = windows.filter((w) => w.name !== "" && this.state.edges[w.name] === undefined);
    for (const window of fresh) {
      this.state = dockMove(this.state, window.name, window.edge);
      if (window.hasAttribute("open")) this.state = dockOpen(this.state, window.name, true);
    }
    const key = (list: CamoToolWindow[]): string =>
      list.map((w) => `${w.name}|${w.heading}|${w.icon}`).join();
    if (key(windows) !== key(this.windows)) this.windows = windows;
  }

  #change(next: CamoDockSnapshot): void {
    this.state = next;
    this.dispatchEvent(
      new CustomEvent<CamoDockSnapshot>("camo-dock-change", {
        detail: this.snapshot(),
        bubbles: true,
        composed: true,
      }),
    );
  }

  open(name: string): void {
    this.#change(dockOpen(this.state, name, true));
  }
  close(name: string): void {
    this.#change(dockOpen(this.state, name, false));
  }
  toggle(name: string): void {
    this.#change(dockOpen(this.state, name, !this.state.open.includes(name)));
  }
  move(name: string, edge: CamoDockEdge): void {
    this.#change(dockMove(this.state, name, edge));
  }
  maximize(name: string): void {
    this.#change({ ...dockOpen(this.state, name, true), maximized: name });
  }
  restore(): void {
    this.#change({ ...this.state, maximized: null });
  }

  /** Opens a window and moves focus into its content. */
  async focusWindow(name: string): Promise<void> {
    this.open(name);
    await this.updateComplete;
    const window = this.windows.find((w) => w.name === name);
    window?.querySelector<HTMLElement>(FOCUSABLE)?.focus();
  }

  /** The arrangement as plain data. */
  snapshot(): CamoDockSnapshot {
    const { edges, open, sizes, maximized, weights } = this.state;
    return {
      edges: { ...edges },
      open: [...open],
      sizes: { ...sizes },
      maximized,
      weights: { ...weights },
    };
  }

  /** Puts back a persisted arrangement. */
  apply(snapshot: CamoDockSnapshot): void {
    this.state = {
      edges: { ...this.state.edges, ...snapshot.edges },
      open: [...snapshot.open],
      sizes: { ...snapshot.sizes },
      maximized: snapshot.maximized,
      weights: { ...snapshot.weights },
    };
  }

  #focusCenter(): void {
    const center = [...this.children].filter((c) => !(c instanceof CamoToolWindow));
    for (const child of center) {
      const target = child.matches(FOCUSABLE)
        ? (child as HTMLElement)
        : child.querySelector<HTMLElement>(FOCUSABLE);
      if (target !== null) return target.focus();
    }
  }

  // How much a pointer or an arrow toward the center grows an edge's dock.
  #sign(edge: CamoDockEdge): number {
    if (edge === "bottom") return -1;
    const rtl = getComputedStyle(this).direction === "rtl";
    return (edge === "left") !== rtl ? 1 : -1;
  }

  readonly #onDividerKey = (edge: CamoDockEdge, event: KeyboardEvent): void => {
    const keys = edge === "bottom" ? ["ArrowUp", "ArrowDown"] : ["ArrowLeft", "ArrowRight"];
    const at = keys.indexOf(event.key);
    const size = this.state.sizes[edge];
    let next: number;
    if (event.key === "Home") next = DOCK_MIN;
    else if (event.key === "End") next = DOCK_MAX;
    else if (at >= 0) next = size + (at === 0 ? -1 : 1) * this.#sign(edge) * STEP;
    else return;
    event.preventDefault();
    this.#change(dockSize(this.state, edge, next));
  };

  readonly #onDividerDown = (edge: CamoDockEdge, event: PointerEvent): void => {
    if (event.button !== 0) return;
    event.preventDefault();
    const box = this.getBoundingClientRect();
    const total = edge === "bottom" ? box.height : box.width;
    const at = (e: PointerEvent): number => (edge === "bottom" ? e.clientY : e.clientX);
    const start = at(event);
    const size = this.state.sizes[edge];
    const sign = this.#sign(edge);
    this.#dragging = edge;
    const move = (e: PointerEvent): void => {
      this.state = dockSize(this.state, edge, size + ((at(e) - start) * sign) / total);
    };
    const end = (): void => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      this.#dragging = null;
      this.#change({ ...this.state });
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
  };

  // The windows of an edge's stack with their sizes along the stack, for the divider after the `index`-th.
  #measure(edge: CamoDockEdge): { name: string; size: number }[] {
    return this.#shown(edge).map((w) => {
      const box = w.getBoundingClientRect();
      return { name: w.name, size: edge === "bottom" ? box.width : box.height };
    });
  }

  // How much a pointer or an arrow toward the end of the stack grows the window before the divider.
  #stackSign(edge: CamoDockEdge): number {
    return edge === "bottom" && getComputedStyle(this).direction === "rtl" ? -1 : 1;
  }

  readonly #onStackKey = (edge: CamoDockEdge, index: number, event: KeyboardEvent): void => {
    const keys = edge === "bottom" ? ["ArrowLeft", "ArrowRight"] : ["ArrowUp", "ArrowDown"];
    const at = keys.indexOf(event.key);
    if (at < 0) return;
    event.preventDefault();
    const step = (at === 0 ? -1 : 1) * this.#stackSign(edge) * 24;
    this.#change(dockDivide(this.state, this.#measure(edge), index, step));
  };

  readonly #onStackDown = (edge: CamoDockEdge, index: number, event: PointerEvent): void => {
    if (event.button !== 0) return;
    event.preventDefault();
    const stack = this.#measure(edge);
    const at = (e: PointerEvent): number => (edge === "bottom" ? e.clientX : e.clientY);
    const start = at(event);
    const sign = this.#stackSign(edge);
    const move = (e: PointerEvent): void => {
      this.state = dockDivide(this.state, stack, index, (at(e) - start) * sign);
    };
    const end = (): void => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      this.#change({ ...this.state });
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
  };

  override willUpdate(changed: PropertyValues<this>): void {
    void changed;
    applyAria(this, this.#internals, { role: "generic" });
  }

  override updated(): void {
    for (const window of this.windows) window.maximized = this.state.maximized === window.name;
    // Windows stacked on one edge share it by their weights.
    for (const edge of EDGES) {
      const stack = this.#shown(edge);
      const grow = dockGrow(
        this.state,
        stack.map((w) => w.name),
      );
      stack.forEach((w, i) => (w.style.flexGrow = String(grow[i])));
    }
  }

  #shown(edge: CamoDockEdge): CamoToolWindow[] {
    const max = this.state.maximized;
    return this.#on(edge).filter((w) =>
      max === null ? this.state.open.includes(w.name) : w.name === max,
    );
  }

  #on(edge: CamoDockEdge): CamoToolWindow[] {
    return this.windows.filter((w) => this.state.edges[w.name] === edge);
  }

  #stripe(edge: CamoDockEdge): TemplateResult | typeof nothing {
    const windows = this.#on(edge);
    if (windows.length === 0) return nothing;
    return html`<div class="stripe ${edge}" part="stripe" role="toolbar" aria-label="${edge} tool windows" aria-orientation=${edge === "bottom" ? "horizontal" : "vertical"}>
      ${windows.map((w) => {
        const icon = w.icon === null ? null : resolveIcon(w.icon);
        return html`<button
          type="button"
          data-window=${w.name}
          aria-label=${w.heading}
          title=${w.heading}
          aria-pressed=${this.state.open.includes(w.name) ? "true" : "false"}
          @click=${(): void => this.toggle(w.name)}
        >
          ${
            icon === null
              ? html`<span class="word">${w.heading}</span>`
              : html`<svg viewBox=${icon.viewBox} aria-hidden="true"><path d=${/d="([^"]+)"/.exec(icon.svg)?.[1] ?? ""}></path></svg>`
          }
        </button>`;
      })}
    </div>`;
  }

  // The divider between two windows stacked on one edge, after the `index`-th.
  #stackDivider(edge: CamoDockEdge, shown: CamoToolWindow[], index: number): TemplateResult {
    const skin = this.#cx.skin;
    const renderer = skin?.splitPane;
    const [a, b] = [shown[index]!, shown[index + 1]!];
    const grow = dockGrow(
      this.state,
      shown.map((w) => w.name),
    );
    const share = Math.round((grow[index]! / (grow[index]! + grow[index + 1]!)) * 100);
    return html`<div
      class="divider ${edge === "bottom" ? "" : "across"}"
      part="divider"
      role="separator"
      tabindex="0"
      data-stack=${edge}
      aria-label="Resize ${a.heading} and ${b.heading}"
      aria-orientation=${edge === "bottom" ? "vertical" : "horizontal"}
      aria-valuenow=${share}
      aria-valuemin="0"
      aria-valuemax="100"
      @keydown=${(e: KeyboardEvent): void => this.#onStackKey(edge, index, e)}
      @pointerdown=${(e: PointerEvent): void => this.#onStackDown(edge, index, e)}
    >
      ${
        renderer === undefined || skin === undefined
          ? nothing
          : renderer.render({
              state: { dragging: false, collapsedBefore: false, collapsedAfter: false },
              slots: {},
              theme: tokens,
              style: renderer.defaults(tokens),
              skin,
            })
      }
    </div>`;
  }

  #dock(edge: CamoDockEdge): TemplateResult | typeof nothing {
    const max = this.state.maximized;
    const shown = this.#on(edge).filter((w) =>
      max === null ? this.state.open.includes(w.name) : w.name === max,
    );
    if (shown.length === 0) return nothing;
    const share = `${this.state.sizes[edge] * 100}%`;
    const dock = html`<div
      class="dock ${edge} ${max === null ? "" : "max"}"
      part="dock"
      style=${max !== null ? "" : edge === "bottom" ? `block-size: ${share}` : `inline-size: ${share}`}
    >
      ${shown.map((w, i) => html`${i === 0 || max !== null ? nothing : this.#stackDivider(edge, shown, i - 1)}<slot name="tool-${w.name}"></slot>`)}
    </div>`;
    if (max !== null) return dock;
    const skin = this.#cx.skin;
    const renderer = skin?.splitPane;
    const divider = html`<div
      class="divider ${edge === "bottom" ? "across" : ""}"
      part="divider"
      role="separator"
      tabindex="0"
      data-edge=${edge}
      aria-label="Resize the ${edge} dock"
      aria-orientation=${edge === "bottom" ? "horizontal" : "vertical"}
      aria-valuenow=${Math.round(this.state.sizes[edge] * 100)}
      aria-valuemin=${DOCK_MIN * 100}
      aria-valuemax=${DOCK_MAX * 100}
      @keydown=${(e: KeyboardEvent): void => this.#onDividerKey(edge, e)}
      @pointerdown=${(e: PointerEvent): void => this.#onDividerDown(edge, e)}
    >
      ${
        renderer === undefined || skin === undefined
          ? nothing
          : renderer.render({
              state: {
                dragging: this.#dragging === edge,
                collapsedBefore: false,
                collapsedAfter: false,
              },
              slots: {},
              theme: tokens,
              style: renderer.defaults(tokens),
              skin,
            })
      }
    </div>`;
    return edge === "left" ? html`${dock}${divider}` : html`${divider}${dock}`;
  }

  override render(): TemplateResult {
    const skin = this.#cx.skin;
    const max = this.state.maximized;
    return html`${skin === undefined ? nothing : cssBlock(skin.splitPane.styles)}${this.#stripe("left")}
      <div class="middle">
        <div class="row">
          ${this.#dock("left")}
          <div class="center" part="center" ?hidden=${max !== null} style=${max !== null ? "display: none" : ""}><slot></slot></div>
          ${this.#dock("right")}
        </div>
        ${this.#dock("bottom")}${this.#stripe("bottom")}
      </div>
      ${this.#stripe("right")}`;
  }
}
