import { LitElement, css, html, isServer } from "lit";
import type { CSSResult, PropertyDeclarations, TemplateResult } from "lit";
import { provideGroup } from "../behavior/group.ts";
import { CamouflageController } from "../controller.ts";
import type { NavPlacement } from "../skin/types.ts";
import type { NavItemLike } from "../behavior/navigation.ts";

type Chrome = LitElement & { value: string };

/**
 * `<camo-adaptive-navigation value="home" label="Main"><camo-nav-item slot="items" value="home" label="Home" icon="home"></camo-nav-item><main>…</main></camo-adaptive-navigation>`
 *
 * One set of destinations around a screen, drawn as the window's width asks: a navigation bar under the content on a
 * compact window, a rail beside it on a medium or expanded one, and a permanent drawer on a large one. The widths are
 * the provider's window size classes (600, 840 and 1200 px). Only the navigation changes: the content stays where it is,
 * so it keeps its state, and the items keep the selection. It fills its container's height.
 *
 * @tagname camo-adaptive-navigation
 * @slot items - The `camo-nav-item`s (3 to 5 if it can be a bar).
 * @slot header - A FAB or a logo, above the rail's or the drawer's items; a bar has none.
 * @slot - The current destination's screen.
 * @attr {string} value - The selected item's value.
 * @attr {string} label - The landmark's name ("Main").
 * @attr {boolean} disabled - Disables every item (the contract's `enabled`, inverted).
 * @fires {CustomEvent<CamoBeforeChangeDetail>} camo-before-change - Cancelable, before the selection changes.
 * @fires change - The user picked another item; read `value`.
 * @fires camo-reselect - The user picked the current item again.
 */
export class CamoAdaptiveNavigation extends LitElement {
  static override properties: PropertyDeclarations = {
    value: { type: String },
    label: { type: String },
    disabled: { type: Boolean, reflect: true },
  };

  static override styles: CSSResult = css`
    :host {
      display: flex;
      flex-direction: column;
      block-size: 100%;
      min-block-size: 0;
    }
    .content {
      flex: 1 1 auto;
      min-block-size: 0;
      min-inline-size: 0;
      overflow: auto;
    }
    .chrome {
      flex: none;
    }
    /* A bar goes under the content; a rail or a drawer beside it. */
    .chrome.bar {
      order: 1;
    }
    :host([data-side]) {
      flex-direction: row;
    }
  `;

  declare value: string;
  declare label: string | null;
  declare disabled: boolean;

  readonly #cx: CamouflageController = new CamouflageController(this);
  // What a server drew, which the first render here must match before the measured width has its say.
  #drawn: NavPlacement | null = null;

  constructor() {
    super();
    this.value = "";
    this.label = null;
    this.disabled = false;
    const server = isServer ? null : this.shadowRoot?.querySelector(".chrome")?.localName;
    if (server !== null && server !== undefined)
      this.#drawn = server.endsWith("-bar") ? "bar" : server.endsWith("-rail") ? "rail" : "drawer";
    // An item that asked before the chrome was drawn (and on a server) hears it from here.
    provideGroup(this, (child) => {
      if (!("placement" in child)) return;
      const item = child as unknown as NavItemLike;
      item.placement = this.#placement;
      item.selected = item.value === this.value;
      item.disabled = item.hasAttribute("disabled") || this.disabled;
    });
  }

  /** What the navigation is drawn as now. */
  get #placement(): NavPlacement {
    if (this.#drawn !== null) return this.#drawn;
    const size = this.#cx.environment.windowSize;
    return size === "large" ? "drawer" : size === "compact" ? "bar" : "rail";
  }

  get #chrome(): Chrome | null {
    return this.renderRoot?.querySelector<Chrome>(".chrome") ?? null;
  }

  // The chrome holds the pick; the element's own value follows it.
  readonly #onChange = (event: Event): void => {
    if (event.target !== this.#chrome) return;
    this.value = (event.target as Chrome).value;
    this.dispatchEvent(new Event("change", { bubbles: true }));
  };

  readonly #onItems = (): void => this.#chrome?.requestUpdate();

  override firstUpdated(): void {
    if (this.#drawn === null) return;
    this.#drawn = null;
    this.requestUpdate();
  }

  override updated(): void {
    this.toggleAttribute("data-side", this.#placement !== "bar");
    this.#chrome?.requestUpdate();
  }

  override render(): TemplateResult {
    const items = html`<slot name="items" @slotchange=${this.#onItems}></slot>`;
    const header = html`<slot name="header" slot="header"></slot>`;
    const label = this.label ?? "";
    const chrome =
      this.#placement === "bar"
        ? html`<camo-navigation-bar
            class="chrome bar"
            exportparts="bar"
            .value=${this.value}
            label=${label}
            ?disabled=${this.disabled}
            @change=${this.#onChange}
            >${items}</camo-navigation-bar
          >`
        : this.#placement === "rail"
          ? html`<camo-navigation-rail
              class="chrome"
              exportparts="rail"
              .value=${this.value}
              label=${label}
              ?disabled=${this.disabled}
              @change=${this.#onChange}
              >${header}${items}</camo-navigation-rail
            >`
          : html`<camo-navigation-drawer
              class="chrome"
              exportparts="drawer"
              .value=${this.value}
              label=${label}
              ?disabled=${this.disabled}
              @change=${this.#onChange}
              >${header}${items}</camo-navigation-drawer
            >`;
    return html`${chrome}
      <div class="content" part="content"><slot></slot></div>`;
  }
}
