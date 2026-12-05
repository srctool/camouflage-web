# @srctool/camouflage-skin-minimal

The **Minimal** skin for [Camouflage for web](https://github.com/srctool/camouflage-web): Camouflage's own flat, hairline dialect. A skin is a package of
renderers, one per component, plus a surface treatment, interaction feedback and starter themes. The elements come from
`@srctool/camouflage-core`; this package gives them their look.

## Install

```sh
npm install @srctool/camouflage-core @srctool/camouflage-skin-minimal
```

## Use

```html
<camo-provider skin="minimal" scheme="light">
  <camo-button text="Save"></camo-button>
</camo-provider>
<script type="module">
  import "@srctool/camouflage-skin-minimal/register";
  import "@srctool/camouflage-core/define";
</script>
```

`/register` makes `skin="minimal"` work. Importing the main entry does not register anything.

## Links

- [Getting started](https://github.com/srctool/camouflage-web/blob/main/docs/getting-started.md): plain HTML, React, Vue, Svelte, Angular and server rendering.
- [Element reference](https://github.com/srctool/camouflage-web/blob/main/docs/api.md): every attribute, property, event and slot.
- [Documentation](https://camouflage.srctool.com/docs/web) and the [gallery](https://camouflage.srctool.com/web/index.html).
- [Source and issues](https://github.com/srctool/camouflage-web).

## License

Apache-2.0.
