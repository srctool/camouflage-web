import { LitElement, css, html } from "lit";
import type { CSSResult, PropertyDeclarations, TemplateResult } from "lit";
import { camoMatch } from "../behavior/matcher.ts";
import type { CamoMatchKind } from "../skin/types.ts";
import { highlighted } from "../skin/highlight.ts";

/**
 * `<camo-highlighted-text text="featureLogin" query="fLog"></camo-highlighted-text>`
 *
 * A text with the parts that match `query` marked, for a list the app filters itself (with `camoMatch`). The highlight is
 * `--camo-speed-search-highlight-color` and `--camo-speed-search-highlight-text-color`.
 *
 * @tagname camo-highlighted-text
 * @attr {string} text - What is shown.
 * @attr {string} query - What was typed.
 * @attr {"auto"|"prefix"|"substring"|"camel-hump"|"fuzzy"} match-kind - How it matches (`auto`).
 */
export class CamoHighlightedText extends LitElement {
  static override properties: PropertyDeclarations = {
    text: { type: String },
    query: { type: String },
    matchKind: { type: String, attribute: "match-kind" },
  };

  static override styles: CSSResult = css`
    :host {
      display: inline;
    }
  `;

  declare text: string;
  declare query: string;
  declare matchKind: CamoMatchKind;

  constructor() {
    super();
    this.text = "";
    this.query = "";
    this.matchKind = "auto";
  }

  override render(): TemplateResult {
    const match = camoMatch(this.query, this.text, this.matchKind);
    return html`${highlighted(this.text, match?.ranges)}`;
  }
}
