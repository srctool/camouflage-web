// One scenario of every component on Next.js: server-rendered with shadow roots, hydrated with no error.
// (The pixel comparison of every scenario is the plain Node sample's.)
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

const file = JSON.parse(
  readFileSync(new URL("../../../scenarios/scenarios.json", import.meta.url), "utf8"),
) as { scenarios: { name: string; component: string }[] };

const first = new Map<string, string>();
for (const s of file.scenarios) if (!first.has(s.component)) first.set(s.component, s.name);

for (const [component, name] of first) {
  test(`${component} is rendered by Next and hydrates`, async ({ page, request }) => {
    const url = `/scenario?name=${name}&skin=minimal&scheme=light`;
    const html = await (await request.get(url)).text();
    expect(html).toContain(`<camo-${component}`);
    expect(html).toContain("shadowrootmode");
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    await page.goto(url);
    await page.waitForFunction(() => customElements.get("camo-provider") !== undefined);
    await page.evaluate(async () => {
      const all = [...document.querySelectorAll("*")].filter(
        (e): e is Element & { updateComplete: Promise<boolean> } => "updateComplete" in e,
      );
      await Promise.all(all.map((e) => e.updateComplete));
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    });
    expect(errors).toEqual([]);
  });
}
