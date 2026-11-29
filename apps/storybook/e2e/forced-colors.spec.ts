// Windows' high contrast (forced colors) drops shadows and repaints colors: every component with something to operate
// still draws its keyboard focus there, as an outline. Chromium and Firefox emulate the mode.
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { expandScenarios } from "../../../scenarios/expand.ts";
import type { ScenarioFile } from "../../../scenarios/expand.ts";

const file = JSON.parse(
  readFileSync(new URL("../../../scenarios/scenarios.json", import.meta.url), "utf8"),
) as ScenarioFile;

const first = new Map<string, ReturnType<typeof expandScenarios>[number]>();
for (const v of expandScenarios(file)) {
  if (v.mode !== "light" || v.textScale !== 1 || v.direction !== "ltr") continue;
  if (v.scenario.props?.["open"] === true || v.scenario.props?.["disabled"] === true) continue;
  const key = `${v.scenario.component}_${v.skin}`;
  if (!first.has(key)) first.set(key, v);
}

for (const [key, v] of first) {
  test(`${key} draws its focus in forced colors`, async ({ page, browserName }) => {
    test.skip(browserName === "webkit", "WebKit has no forced colors");
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.emulateMedia({ forcedColors: "active", reducedMotion: "reduce" });
    const request = {
      scenario: v.scenario,
      skin: v.skin,
      mode: "light",
      textScale: 1,
      direction: "ltr",
    };
    await page.goto(
      `/web/iframe.html?id=harness-scenario--scenario&viewMode=story&scenario=${encodeURIComponent(JSON.stringify(request))}`,
    );
    await page.waitForSelector("#harness camo-provider");
    await page.waitForTimeout(100);
    // Something before the component, so that one Tab lands in it.
    await page.evaluate(() => {
      const before = document.createElement("button");
      before.id = "before";
      before.textContent = "before";
      document.querySelector("#harness")!.prepend(before);
      before.focus();
    });
    await page.keyboard.press("Tab");
    await page.waitForTimeout(60);
    const result = await page.evaluate((component) => {
      const host = document.querySelector(`camo-${component}`);
      if (
        host === null ||
        !(host === document.activeElement || host.contains(document.activeElement))
      )
        return "nothing to operate";
      const all: Element[] = [];
      const visit = (node: Element): void => {
        all.push(node);
        for (const child of node.shadowRoot?.children ?? []) visit(child);
        for (const child of node.children) visit(child);
      };
      visit(host);
      const ring = all.some((e) => {
        const s = getComputedStyle(e);
        return s.outlineStyle !== "none" && Number.parseFloat(s.outlineWidth) > 0;
      });
      return ring ? "ring" : "no ring";
    }, v.scenario.component);
    expect(result).not.toBe("no ring");
    expect(errors).toEqual([]);
  });
}
