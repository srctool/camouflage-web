import { publicApiPlugin } from "./tools/manifest-public.mjs";

export default {
  globs: [
    "packages/core/src/components/*.ts",
    "packages/core/src/provider/*.ts",
    "packages/charts/src/components/*.ts",
  ],
  exclude: ["**/*.d.ts"],
  litelement: true,
  plugins: [publicApiPlugin()],
  // The analyzer would otherwise write its output path into the root package.json on every run.
  packagejson: false,
};
