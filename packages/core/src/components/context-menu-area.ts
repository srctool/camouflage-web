import { LitElement, css, html, isServer } from "lit";
import type { CSSResult, PropertyDeclarations, TemplateResult } from "lit";
import { deepActive, onContextRequest, pointAnchor } from "../behavior/context.ts";
import type { CamoMenu } from "./menu.ts";

/**
 * `<camo-context-menu-area><camo-list-item headline="report.pdf"></camo-list-item><camo-menu-item slot="items" text="Copy"></camo-menu-item></camo-context-menu-area>`
 *
 * A menu for what is inside it: a right-click (or a long press on touch, or the Menu key or Shift+F10 on something
 * focused inside) opens the entries in the `items` slot at that point. The browser's own context menu is replaced only
 * inside the area. It takes no box of its own. The keys and the entries are `camo-menu`'s, submenus included, and focus
 * returns to what had it.
 *
 * @tagname camo-context-menu-area
 * @slot - What the menu is for.
 * @slot items - The entries: `camo-menu-item`, `camo-menu-divider`, `camo-menu-group`, `camo-menu-submenu`.
 * @attr {boolean} open - Whether the menu is shown.
 * @attr {boolean} disabled - Leaves the browser's own menu (the contract's `enabled`, inverted).
 * @fires camo-open - The menu opened.
 * @fires camo-close - The menu closed.
 */
export class CamoContextMenuArea extends LitElement {
  static override properties: PropertyDeclarations = {
    open: { type: Boolean, reflect: true },
    disabled: { type: Boolean, reflect: true },
  };

  static override styles: CSSResult = css`
    :host,
    camo-menu {
      display: contents;
    }
  `;

  declare open: boolean;
  declare disabled: boolean;

  constructor() {
    super();
    this.open = false;
    this.disabled = false;
    if (isServer) return;
    onContextRequest(this, (x, y, path) => {
      if (this.disabled) return false;
      // A press on the menu itself keeps it as it is, and shows no browser menu over it.
      if (
        path.some(
          (n) => n instanceof Element && (n.localName === "camo-menu" || n.slot === "items"),
        )
      )
        return true;
      void this.show(x, y);
      return true;
    });
  }

  // The menu walks the entries only, not a menu that happens to be in the content.
  readonly #entries = {
    querySelectorAll: (selector: string): Element[] =>
      [...this.children]
        .filter((child) => child.slot === "items")
        .flatMap((child) => [
          ...(child.matches(selector) ? [child] : []),
          ...child.querySelectorAll(selector),
        ]),
  } as unknown as ParentNode;

  get #menu(): CamoMenu | null {
    return this.renderRoot?.querySelector<CamoMenu>("camo-menu") ?? null;
  }

  /** Opens the menu at a point of the viewport. */
  async show(x: number, y: number): Promise<void> {
    const menu = this.#menu;
    if (menu === null) return;
    if (menu.open) {
      menu.hide();
      await menu.updateComplete;
    }
    menu.anchorElement = pointAnchor(x, y, deepActive());
    await menu.show("first");
  }

  hide(): void {
    this.#menu?.hide();
  }

  override render(): TemplateResult {
    return html`<slot></slot>
      <camo-menu
        .manual=${true}
        .itemsRoot=${this.#entries}
        @camo-open=${(): void => void (this.open = true)}
        @camo-close=${(): void => void (this.open = false)}
      >
        <slot name="items"></slot>
      </camo-menu>`;
  }
}
