// Tree-shaking in the bundlers apps use (Vite and webpack): an app that imports one class gets that component and what
// it needs, not the library. Checked by size and by a tag string that only an unrelated component carries.
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { build } from "vite";
import webpack from "webpack";

const root = new URL("..", import.meta.url).pathname;
const dir = join(root, "node_modules", ".cache", "camo-tree-shaking");
rmSync(dir, { recursive: true, force: true });
mkdirSync(dir, { recursive: true });
const entry = join(dir, "entry.mjs");
writeFileSync(
  entry,
  `import { CamoButton } from "@srctool/camouflage-core"; console.log(CamoButton);`,
);
// Text that only the data table, the tree and the carousel carry.
const UNRELATED = ["camo-sort-change", "camo-load-children", "camo-slide-change"];

const read = (out) =>
  readdirSync(out, { recursive: true })
    .filter((f) => String(f).endsWith(".js"))
    .map((f) => readFileSync(join(out, String(f)), "utf8"))
    .join("\n");

const results = {};
const viteOut = join(dir, "vite");
await build({
  root: dir,
  logLevel: "silent",
  configFile: false,
  build: {
    outDir: viteOut,
    modulePreload: false,
    lib: { entry, formats: ["es"], fileName: "app" },
  },
});
results.vite = read(viteOut);

const webpackOut = join(dir, "webpack");
await new Promise((resolve, reject) =>
  webpack(
    {
      mode: "production",
      context: root,
      entry,
      output: { path: webpackOut, filename: "app.js" },
      resolve: { conditionNames: ["import", "default", "browser"] },
      performance: { hints: false },
    },
    (error, stats) =>
      (error ?? stats.hasErrors()) ? reject(error ?? new Error(stats.toString())) : resolve(),
  ),
);
results.webpack = read(webpackOut);

const failures = [];
for (const [bundler, code] of Object.entries(results)) {
  const bytes = gzipSync(code).length;
  console.log(`${bundler}: one button is ${bytes} bytes gzipped`);
  if (bytes > 20_000)
    failures.push(`${bundler}: a button is ${bytes} bytes; the library is not shaken off`);
  for (const text of UNRELATED)
    if (code.includes(text)) failures.push(`${bundler}: the button's bundle still holds "${text}"`);
}
if (failures.length > 0) {
  console.error(`Tree-shaking check failed:\n  ${failures.join("\n  ")}`);
  process.exit(1);
}
console.log("Tree-shaking check passed.");
