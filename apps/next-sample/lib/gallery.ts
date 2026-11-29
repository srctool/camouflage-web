// The gallery: every component of `scenarios/scenarios.json` on its own page, server-rendered by Next.
import type { TemplateResult } from "lit";
import { html, unsafeStatic } from "lit/static-html.js";
import { scenarioMarkup } from "../../../scenarios/expand";
import type { Scenario } from "../../../scenarios/expand";
import file from "../../../scenarios/scenarios.json";

export function galleryPage(name: string, skin: string, scheme: string): TemplateResult | null {
  const scenario = (file.scenarios as unknown as Scenario[]).find((s) => s.name === name);
  if (scenario === undefined) return null;
  const density = scenario.density === undefined ? "" : ` density="${scenario.density}"`;
  return html`<camo-provider skin=${skin} scheme=${scheme} class="page" ${unsafeStatic(density)}>
    ${html`${unsafeStatic(scenarioMarkup(scenario))}`}
  </camo-provider>`;
}
