# @srctool/camouflage-charts

Charts for [Camouflage for web](https://github.com/srctool/camouflage-web), without a chart library: sparkline, line,
area, bar, pie and donut, drawn with SVG and HTML and themed by the skin around them. Each chart has a table fallback,
and takes its data as JSON attributes or properties, so a server can draw it. It depends on `@srctool/camouflage-core`
only.

## Install

```sh
npm install @srctool/camouflage-core @srctool/camouflage-skin-minimal @srctool/camouflage-charts
```

## Use

```html
<camo-provider skin="minimal">
  <camo-line-chart title="Sales" categories='["Jan","Feb"]' series='[{"name":"North","values":[3,9]}]'></camo-line-chart>
</camo-provider>
<script type="module">
  import "@srctool/camouflage-skin-minimal/register";
  import "@srctool/camouflage-core/define";
  import "@srctool/camouflage-charts/define";
</script>
```

`/define` defines the chart elements. For React and Vue there are typings under `/react` and `/vue`.

## Links

- [Getting started](https://github.com/srctool/camouflage-web/blob/main/docs/getting-started.md): plain HTML, React, Vue, Svelte, Angular and server rendering.
- [Element reference](https://github.com/srctool/camouflage-web/blob/main/docs/api.md): every attribute, property, event and slot.
- [Documentation](https://camouflage.srctool.com/docs/web) and the [gallery](https://camouflage.srctool.com/web/index.html).
- [Source and issues](https://github.com/srctool/camouflage-web).

## License

Apache-2.0.
