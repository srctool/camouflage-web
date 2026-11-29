// The sample's client: hydration support first, then every skin and element, and the demo icons.
import "@lit-labs/ssr-client/lit-element-hydrate-support.js";
import "@srctool/camouflage-skin-minimal/register";
import "@srctool/camouflage-skin-material/register";
import "@srctool/camouflage-skin-cupertino/register";
import "@srctool/camouflage-skin-fluent/register";
import "@srctool/camouflage-skin-carbon/register";
import "@srctool/camouflage-charts/define";
import { registerDemoIcons } from "../../scenarios/icons.ts";

registerDemoIcons();
// Defining the elements upgrades them at once, so the icons and skins are in place first.
await import("@srctool/camouflage-core/define");
