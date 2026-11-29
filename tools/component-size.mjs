// A size budget for every element on its own: what an app ships when it imports one class from core or charts and
// bundles it, which is also the check that the rest of the library is shaken off. Budgets are gzip bytes in
// `component-budgets.json`, about 10% above the size when they were set; `--update` rewrites them (do that in a pull
// request that says the new sizes).
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { rolldown } from "rolldown";

const root = new URL("..", import.meta.url).pathname;
const budgetsFile = join(root, "tools", "component-budgets.json");
const dir = join(root, "node_modules", ".cache", "camo-component-size");
mkdirSync(dir, { recursive: true });

async function size(code, name) {
  const file = join(dir, `${name}.mjs`);
  writeFileSync(file, code);
  const bundle = await rolldown({
    input: file,
    cwd: root,
    resolve: { conditionNames: ["import", "default"] },
    logLevel: "silent",
  });
  const { output } = await bundle.generate({ format: "esm", minify: true });
  await bundle.close();
  return gzipSync(output.map((chunk) => ("code" in chunk ? chunk.code : "")).join("")).length;
}

const targets = [];
for (const [pkg, entry] of [
  ["@srctool/camouflage-core", "core"],
  ["@srctool/camouflage-charts", "charts"],
]) {
  const module = await import(join(root, "packages", entry, "dist", "index.js"));
  for (const [name, value] of Object.entries(module))
    if (name.startsWith("Camo") && typeof value === "function" && value.prototype instanceof Object)
      if ("elementProperties" in value || "finalized" in value) targets.push([pkg, name]);
}

const update = process.argv.includes("--update");
const budgets = update ? {} : JSON.parse(readFileSync(budgetsFile, "utf8"));
const rows = [];
for (const [pkg, name] of targets.sort((a, b) => a[1].localeCompare(b[1]))) {
  const bytes = await size(`import { ${name} } from "${pkg}"; console.log(${name});`, name);
  if (update) budgets[name] = Math.ceil((bytes * 1.1) / 500) * 500;
  rows.push({ name, bytes, budget: budgets[name] });
}
if (update) writeFileSync(budgetsFile, `${JSON.stringify(budgets, null, 2)}\n`);

const everything = await size(`import "@srctool/camouflage-core/define";`, "everything");
const failures = [];
for (const row of rows) {
  if (row.budget === undefined) failures.push(`${row.name} has no budget (run with --update)`);
  else if (row.bytes > row.budget)
    failures.push(`${row.name} is ${row.bytes} bytes gzipped, over its ${row.budget}`);
  // Shaken: one element is never the whole library.
  if (row.bytes > everything * 0.6)
    failures.push(`${row.name} pulls in ${row.bytes} of the library's ${everything} bytes`);
}
const sorted = [...rows].sort((a, b) => b.bytes - a.bytes);
console.log(`${rows.length} elements; every element together is ${everything} bytes gzipped.`);
console.log(
  `Largest: ${sorted
    .slice(0, 3)
    .map((r) => `${r.name} ${r.bytes}`)
    .join(", ")}.`,
);
console.log(
  `Smallest: ${sorted
    .slice(-3)
    .map((r) => `${r.name} ${r.bytes}`)
    .join(", ")}.`,
);
if (failures.length > 0) {
  console.error(`Component size check failed:\n  ${failures.join("\n  ")}`);
  process.exit(1);
}
console.log("Component size check passed.");
