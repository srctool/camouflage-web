// Every scenario, server-rendered and hydrated, under every skin: the server draws shadow roots, hydration raises no
// error, and the page looks the same before and after (what only a browser can draw is listed, with why).
import { readFileSync, writeFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import type { Browser } from "@playwright/test";
import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";

interface Scenario {
  name: string;
  component: string;
  skins?: string[];
  properties?: unknown;
  surface?: string;
  props?: Record<string, unknown>;
}

const file = JSON.parse(
  readFileSync(new URL("../../../scenarios/scenarios.json", import.meta.url), "utf8"),
) as { defaults: { skins: string[] }; scenarios: Scenario[] };

// Why a server cannot draw the finished look of some scenarios (docs/server-rendering.md lists the same). Each is still
// server-rendered and hydrated with no error; only the pixel comparison is left out.
const BROWSER_ONLY: Record<string, string> = {
  "text-field-multiline": "a textarea's value is set by script",
  "top-bar-title-content": "whether the title is replaced is read from the children",
  select: "the chosen label is read from the options (set selected-label for a server)",
  "toolbar-overflow": "what folds into the menu is measured",
  "adaptive-navigation":
    "the window size is measured (a server draws the rail of an expanded window)",
  "dock-layout": "the tool windows are read from the children",
  breadcrumb: "the trail is read from the children",
  "breadcrumb-overflow": "the trail is read from the children",
  "breadcrumb-max": "the trail is read from the children",
  carousel: "the controls count the slides",
  "carousel-peek": "the dots count the slides",
  scrollbar: "the thumb is measured",
  "scrollbar-horizontal": "the thumb is measured",
  "avatar-image": "the picture replaces the initials when it loads",
  "avatar-group": "the +N counts the children",
  "image-failed": "a failure is only known to a browser that tried",
  "line-chart-time": "labels are thinned to the measured width",
};

function drawnInTheBrowser(s: Scenario): string | null {
  if (s.properties !== undefined) return "its data is a property, which a server is not given";
  if (s.props?.["open"] === true) return "it opens in the top layer, which needs script";
  if (["snackbar", "tooltip", "modal-drawer", "modal-side-sheet"].includes(s.component))
    return "it opens in the top layer, which needs script";
  return BROWSER_ONLY[s.name] ?? null;
}

async function shot(browser: Browser, path: string, script: boolean, errors: string[]) {
  const context = await browser.newContext({
    javaScriptEnabled: script,
    reducedMotion: "reduce",
    viewport: { width: 600, height: 500 },
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(path);
  if (script) {
    await page.evaluate(async () => {
      await customElements.whenDefined("camo-provider");
      for (let round = 0; round < 3; round++) {
        const all = [...document.querySelectorAll("*")].filter(
          (e): e is Element & { updateComplete: Promise<boolean> } => "updateComplete" in e,
        );
        await Promise.all(all.map((e) => e.updateComplete));
      }
      await document.fonts.ready;
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    });
  }
  const png = await page.screenshot({ animations: "disabled" });
  await context.close();
  return PNG.sync.read(png);
}

for (const skin of file.defaults.skins) {
  for (const s of file.scenarios.filter((x) => (x.skins ?? file.defaults.skins).includes(skin))) {
    test(`${s.name} under ${skin}`, async ({ browser, request }, testInfo) => {
      const url = `/scenario?name=${s.name}&skin=${skin}&scheme=light`;
      const html = await (await request.get(`${url}&nojs`)).text();
      expect(html, "the server renders shadow roots").toContain(`<camo-${s.component}`);
      expect(html).toContain("shadowrootmode");
      const errors: string[] = [];
      const after = await shot(browser, url, true, errors);
      expect(errors, "hydration raises no error").toEqual([]);
      const why = drawnInTheBrowser(s);
      if (why !== null) return;
      const before = await shot(browser, `${url}&nojs`, false, errors);
      const count = pixelmatch(before.data, after.data, undefined, before.width, before.height, {
        threshold: 0.1,
      });
      if (count >= 60) {
        writeFileSync(testInfo.outputPath("server.png"), PNG.sync.write(before));
        writeFileSync(testInfo.outputPath("hydrated.png"), PNG.sync.write(after));
      }
      expect(count, "pixels that move at hydration").toBeLessThan(60);
    });
  }
}
