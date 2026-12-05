# @srctool/camouflage-skin-fluent

The **Fluent** skin for [Camouflage for web](https://github.com/srctool/camouflage-web): Fluent 2, with Solid, Acrylic and Mica surfaces. A skin is a package of
renderers, one per component, plus a surface treatment, interaction feedback and starter themes. The elements come from
`@srctool/camouflage-core`; this package gives them their look.

## Install

```sh
npm install @srctool/camouflage-core @srctool/camouflage-skin-fluent
```

## Use

```html
<camo-provider skin="fluent" scheme="light">
  <camo-button text="Save"></camo-button>
</camo-provider>
<script type="module">
  import "@srctool/camouflage-skin-fluent/register";
  import "@srctool/camouflage-core/define";
</script>
```

`/register` makes `skin="fluent"` work. Importing the main entry does not register anything.

`/factory` makes a theme from your own brand color and density:

```js
import { fluentTheme } from "@srctool/camouflage-skin-fluent/factory";
```

## Links

- [Getting started](https://github.com/srctool/camouflage-web/blob/main/docs/getting-started.md): plain HTML, React, Vue, Svelte, Angular and server rendering.
- [Element reference](https://github.com/srctool/camouflage-web/blob/main/docs/api.md): every attribute, property, event and slot.
- [Documentation](https://camouflage.srctool.com/docs/web) and the [gallery](https://camouflage.srctool.com/web/index.html).
- [Source and issues](https://github.com/srctool/camouflage-web).

## License

Apache-2.0.
