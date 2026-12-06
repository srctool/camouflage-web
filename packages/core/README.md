# @srctool/camouflage-core

The core of **Camouflage for web**: the same components, themes and skins as the Kotlin and Flutter libraries, as Web
Components written with [Lit](https://lit.dev). It holds the theme, the provider, the skin contract, the behavior layer
and every component (`camo-button`, `camo-dialog`, `camo-data-table`, `camo-dock-layout` and the rest). It draws
nothing itself: a skin package gives the elements their look.

## Install

```sh
npm install @srctool/camouflage-core @srctool/camouflage-skin-minimal
```

Add the skin you want (`-minimal`, `-material`, `-cupertino`, `-fluent` or `-carbon`); the packages are listed in the
[repository](https://github.com/srctool/camouflage-web#how-it-fits-together).

## Use

```html
<camo-provider skin="minimal">
  <camo-text-field label="Name"></camo-text-field>
  <camo-button text="Save"></camo-button>
</camo-provider>
<script type="module">
  import "@srctool/camouflage-skin-minimal/register";
  import "@srctool/camouflage-core/define";
</script>
```

Importing the main entry never defines an element and never touches `window` or `document`, so it is safe on a server.
`/define` defines every element. For React and Vue there are typings under `/react` and `/vue`, and `/seed` builds a
theme from one brand color.

## Links

- [Getting started](https://github.com/srctool/camouflage-web/blob/main/docs/getting-started.md): plain HTML, React, Vue, Svelte, Angular and server rendering.
- [Element reference](https://github.com/srctool/camouflage-web/blob/main/docs/api.md): every attribute, property, event and slot.
- [Documentation](https://camouflage.srctool.com/docs/web) and the [gallery](https://camouflage.srctool.com/web/index.html).
- [Source and issues](https://github.com/srctool/camouflage-web).

## License

Apache-2.0.
