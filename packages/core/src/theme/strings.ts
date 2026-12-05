// The words a component says itself (a count of matches, "No results"): component-theme fields whose value is text, not
// a CSS value. A theme writes them as plain text; the custom property holds a CSS string, which `themeString` reads
// back. A field here is quoted when the theme becomes custom properties (`themeEntries`).

import { kebab } from "./tokens.ts";

/** The component-theme fields that hold text, by component. */
export const STRING_FIELDS: Readonly<Record<string, readonly string[]>> = {
  speedSearch: ["noMatches", "oneMatch", "matches"],
  commandPalette: ["label", "placeholder", "noResults", "loading"],
  documentTabs: [
    "allDocuments",
    "modified",
    "pinned",
    "close",
    "pin",
    "unpin",
    "moveEarlier",
    "moveLater",
  ],
  dataTable: ["hideColumn", "columns", "resetWidths", "moveEarlier", "moveLater"],
};

/** Plain text as a CSS string literal. */
export function cssString(text: string): string {
  return `"${text.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\a ")}"`;
}

/** The text of a CSS string literal; anything else (an unset property, `none`) is not text. */
export function parseCssString(value: string): string | null {
  const v = value.trim();
  const quote = v[0];
  if ((quote !== '"' && quote !== "'") || v.length < 2 || v[v.length - 1] !== quote) return null;
  return v.slice(1, -1).replace(/\\a ?/gi, "\n").replace(/\\(.)/g, "$1");
}

/**
 * What a component says for one of its fields: the theme's text (`components.<component>.<field>`, from the nearest
 * provider) or `fallback`. `{name}` in the text is replaced from `values`, so a count or a title can sit anywhere in
 * a translation. Where there is no browser (server rendering of the first paint) it is the fallback.
 */
export function themeString(
  element: Element,
  component: string,
  field: string,
  fallback: string,
  values: Readonly<Record<string, string | number>> = {},
): string {
  let text = fallback;
  if (typeof getComputedStyle === "function") {
    const read = parseCssString(
      getComputedStyle(element).getPropertyValue(`--camo-${kebab(component)}-${kebab(field)}`),
    );
    if (read !== null) text = read;
  }
  return text.replace(/\{(\w+)\}/g, (whole, name: string) =>
    name in values ? String(values[name]) : whole,
  );
}
