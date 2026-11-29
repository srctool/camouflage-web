// Bundles the client entry (hydration support, the skins, the demo icons and the elements) for the browser.
import { rolldown } from "rolldown";

const gallery = await rolldown({
  input: new URL("./gallery-client.js", import.meta.url).pathname,
  resolve: { conditionNames: ["import", "default"] },
  logLevel: "warn",
});
// One file: split into chunks, Lit could be evaluated before the hydration support that patches it.
await gallery.write({
  file: new URL("./dist/gallery/gallery-client.js", import.meta.url).pathname,
  format: "esm",
  minify: true,
  codeSplitting: false,
});
await gallery.close();
console.log("gallery bundle written to dist/gallery/gallery-client.js");
