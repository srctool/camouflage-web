// The gallery: every scenario of `scenarios/scenarios.json`, one page each, so every component is server-rendered and
// hydrated, not just the ones a hand-written page uses.
import { readFileSync } from "node:fs";
import type { TemplateResult } from "lit";
import { html, unsafeStatic } from "lit/static-html.js";

interface Scenario {
  name: string;
  component: string;
  density?: string;
  props?: Record<string, string | number | boolean>;
  content?: Record<string, string>;
}

const root = new URL("../../../scenarios/", import.meta.url);
const file = JSON.parse(readFileSync(new URL("scenarios.json", root), "utf8")) as {
  scenarios: Scenario[];
};
// The markup rule is the one the screenshots use. It is loaded at run time (Node strips its types), since it lives
// outside this package.
const { scenarioMarkup } = (await import(new URL("expand.ts", root).href)) as {
  scenarioMarkup(scenario: Scenario): string;
};
const { registerDemoIcons } = (await import(new URL("icons.ts", root).href)) as {
  registerDemoIcons(): void;
};
registerDemoIcons();

export function galleryPage(name: string, skin: string, scheme: string): TemplateResult | null {
  const scenario = file.scenarios.find((s) => s.name === name);
  if (scenario === undefined) return null;
  const density = scenario.density === undefined ? "" : ` density="${scenario.density}"`;
  // A static template, so the server sees the elements in it and renders their shadow roots.
  return html`<camo-provider skin=${skin} scheme=${scheme} class="page" ${unsafeStatic(density)}>
    ${html`${unsafeStatic(scenarioMarkup(scenario))}`}
  </camo-provider>`;
}
