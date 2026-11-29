// What a user gets (#67): every package packed as it would be published, installed from the tarballs into fresh plain,
// React and Vue projects outside the workspace, built with Vite and type-checked. It needs the npm registry for the
// frameworks, so it is run before a release, not on every commit: `node tools/install-check.mjs`.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const work = mkdtempSync(join(tmpdir(), "camo-install-"));
const run = (cwd, command, args) =>
  execFileSync(command, args, { cwd, stdio: "pipe", encoding: "utf8" });

const tarballs = {};
const packed = join(work, "packed");
mkdirSync(packed);
for (const dir of readdirSync(join(root, "packages"))) {
  const out = run(join(root, "packages", dir), "corepack", [
    "pnpm",
    "pack",
    "--pack-destination",
    packed,
  ]);
  const file = out.trim().split("\n").at(-1);
  const name = dir === "core" || dir === "charts" ? `camouflage-${dir}` : `camouflage-${dir}`;
  tarballs[`@srctool/${name}`] = `file:${file}`;
}

const entry = `import "@srctool/camouflage-skin-minimal/register";
import "@srctool/camouflage-skin-material/register";
import "@srctool/camouflage-skin-cupertino/register";
import "@srctool/camouflage-skin-fluent/register";
import "@srctool/camouflage-skin-carbon/register";
import "@srctool/camouflage-core/define";
import "@srctool/camouflage-charts/define";
`;

const projects = {
  plain: {
    dependencies: {},
    files: {
      "index.html": `<!doctype html><camo-provider skin="minimal"><camo-button text="Save"></camo-button></camo-provider><script type="module" src="/main.js"></script>`,
      "main.js": entry,
    },
  },
  react: {
    dependencies: { react: "19.2.3", "react-dom": "19.2.3" },
    dev: { "@types/react": "19.2.7", "@types/react-dom": "19.2.3", typescript: "6.0.3" },
    files: {
      "index.html": `<!doctype html><div id="root"></div><script type="module" src="/main.tsx"></script>`,
      "main.tsx": `${entry}import type {} from "@srctool/camouflage-core/react";
import { createRoot } from "react-dom/client";
createRoot(document.getElementById("root")!).render(
  <camo-provider skin="material">
    <camo-text-field label="Name" value="Ada" />
    <camo-button text="Save" appearance="soft" onClick={() => console.log("saved")} />
  </camo-provider>,
);
`,
      "tsconfig.json": JSON.stringify({
        compilerOptions: {
          jsx: "react-jsx",
          strict: true,
          noEmit: true,
          module: "esnext",
          moduleResolution: "bundler",
          target: "es2022",
          lib: ["es2022", "dom"],
          skipLibCheck: true,
          types: [],
          noUncheckedSideEffectImports: false,
        },
        include: ["main.tsx"],
      }),
    },
    typecheck: true,
  },
  vue: {
    dependencies: { vue: "3.5.27" },
    dev: { "@vitejs/plugin-vue": "^6" },
    files: {
      "index.html": `<!doctype html><div id="root"></div><script type="module" src="/main.js"></script>`,
      "main.js": `${entry}import { createApp } from "vue";
import App from "./App.vue";
createApp(App).mount("#root");
`,
      "App.vue": `<template><camo-provider skin="carbon"><camo-button text="Save" @click="n++" /></camo-provider></template>
<script setup>
import { ref } from "vue";
const n = ref(0);
</script>
`,
      "vite.config.js": `import vue from "@vitejs/plugin-vue";
export default { plugins: [vue({ template: { compilerOptions: { isCustomElement: (t) => t.startsWith("camo-") } } })] };
`,
    },
  },
};

let failed = false;
for (const [name, project] of Object.entries(projects)) {
  const dir = join(work, name);
  mkdirSync(dir);
  writeFileSync(
    join(dir, "package.json"),
    JSON.stringify({
      name: `camo-install-${name}`,
      private: true,
      type: "module",
      dependencies: { ...tarballs, ...project.dependencies },
      devDependencies: { vite: "8.3.8", ...project.dev },
      // The packed packages name each other by version, which is not on the registry yet.
      overrides: tarballs,
    }),
  );
  for (const [file, text] of Object.entries(project.files)) writeFileSync(join(dir, file), text);
  try {
    run(dir, "npm", ["install", "--no-audit", "--no-fund"]);
    if (project.typecheck) run(dir, "npx", ["tsc", "-p", "."]);
    run(dir, "npx", ["vite", "build"]);
    console.log(`${name}: installed${project.typecheck ? ", type-checked" : ""} and built`);
  } catch (error) {
    failed = true;
    console.error(`${name}: FAILED\n${String(error.stdout ?? "")}${String(error.stderr ?? "")}`);
  }
}
if (!failed) rmSync(work, { recursive: true, force: true });
else console.error(`Left in ${work}`);
process.exit(failed ? 1 : 0);
