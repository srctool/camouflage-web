# @srctool/camouflage-skin-carbon

The **Carbon** skin for [Camouflage for web](https://github.com/srctool/camouflage-web): IBM Carbon. A skin is a package of
renderers, one per component, plus a surface treatment, interaction feedback and starter themes. The elements come from
`@srctool/camouflage-core`; this package gives them their look.

## Install

```sh
npm install @srctool/camouflage-core @srctool/camouflage-skin-carbon
```

## Use

```html
<camo-provider skin="carbon" scheme="light">
  <camo-button text="Save"></camo-button>
</camo-provider>
<script type="module">
  import "@srctool/camouflage-skin-carbon/register";
  import "@srctool/camouflage-core/define";
</script>
```

`/register` makes `skin="carbon"` work. Importing the main entry does not register anything.

`/factory` makes a theme from your own brand color and density:

```js
import { carbonTheme } from "@srctool/camouflage-skin-carbon/factory";
```

## Links

- [Getting started](https://github.com/srctool/camouflage-web/blob/main/docs/getting-started.md): plain HTML, React, Vue, Svelte, Angular and server rendering.
- [Element reference](https://github.com/srctool/camouflage-web/blob/main/docs/api.md): every attribute, property, event and slot.
- [Documentation](https://camouflage.srctool.com/docs/web) and the [gallery](https://camouflage.srctool.com/web/index.html).
- [Source and issues](https://github.com/srctool/camouflage-web).

## License

Apache-2.0.
