// The keyboard walk (W10): every component that holds something to operate is reached with Tab, and the focus is drawn.
// Arrow keys and activation inside each are in its own tests.
import { server, userEvent } from "vitest/browser";
import { afterEach, describe, expect, it } from "vitest";
import scenarioFile from "../../scenarios/scenarios.json" with { type: "json" };
import { expandScenarios } from "../../scenarios/expand.ts";
import type { ScenarioFile } from "../../scenarios/expand.ts";
import { mountVariant, resetTextScale } from "../helpers/conformance-browser.ts";
import { SKINS } from "./helpers.ts";

const FOCUSABLE =
  'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select, a[href], [tabindex]:not([tabindex="-1"])';

/** Every element of the flat tree under `root`, shadow roots included. */
function deep(root: Element | ShadowRoot): Element[] {
  const out: Element[] = [];
  const visit = (node: Element | ShadowRoot): void => {
    if (node instanceof Element) {
      out.push(node);
      if (node.shadowRoot !== null) visit(node.shadowRoot);
    }
    for (const child of node.children) visit(child);
  };
  visit(root);
  return out;
}

/** What a focus ring changes: an outline, a shadow, a border or a fill, anywhere in the component. */
const look = (element: Element): string =>
  deep(element)
    .map((e) => {
      const s = getComputedStyle(e);
      return `${s.outlineStyle} ${s.outlineColor} ${s.boxShadow} ${s.borderBottomColor} ${s.backgroundColor}`;
    })
    .join("|");

const file = scenarioFile as ScenarioFile;
// One plain scenario of each component: not a disabled one, and nothing that opens by itself (a dialog or an open menu
// takes the focus itself, which its own tests check).
const variants = expandScenarios(file).filter(
  (v) =>
    v.mode === "light" &&
    v.textScale === 1 &&
    v.direction === "ltr" &&
    v.scenario.props?.["open"] !== true &&
    v.scenario.props?.["disabled"] !== true,
);
const first = new Map<string, (typeof variants)[number]>();
for (const v of variants) {
  const key = `${v.scenario.component} ${v.skin}`;
  if (!first.has(key)) first.set(key, v);
}

afterEach(resetTextScale);

describe.each(SKINS)("keyboard walk under %s", (skin) => {
  let walked = 0;
  for (const variant of [...first.values()].filter((v) => v.skin === skin)) {
    it(variant.scenario.component, async () => {
      const { element } = await mountVariant(variant);
      const operable = deep(element).filter(
        (e) => e.matches(FOCUSABLE) && (e as HTMLElement).checkVisibility(),
      );
      if (operable.length === 0) return;
      walked++;
      const before = document.createElement("button");
      before.textContent = "before";
      element.closest("camo-provider")!.parentElement!.prepend(before);
      before.focus();
      const resting = look(element);
      // Safari's plain Tab skips native buttons unless the user turns that on; Option and Tab reach every control.
      if (server.browser === "webkit") await userEvent.keyboard("{Alt>}{Tab}{/Alt}");
      else await userEvent.tab();
      const inside = (node: Node | null): boolean =>
        node !== null && (node === element || element.contains(node));
      expect(inside(document.activeElement), "Tab reaches the component").toBe(true);
      await new Promise((r) => setTimeout(r, 250));
      expect(look(element), "the focus is drawn").not.toBe(resting);
      before.remove();
    });
  }
  // So the walk can't pass by finding nothing to walk.
  it("walked most of the components that can be operated", () => {
    expect(walked).toBeGreaterThan(30);
  });
});
