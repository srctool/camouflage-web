# Changelog

All notable changes to the web packages. The format follows Keep a Changelog; versions follow Semantic Versioning, and
stay `0.x.y-alpha.N` until the web library is at parity with Kotlin and Flutter ([docs/parity.md](docs/parity.md)).

## [Unreleased]: the first preview, 0.2.0-alpha

### Added

- `@srctool/camouflage-core`: theme, provider, skin contract, behavior layer and the components of v0.1 as Web
  Components, plus menu submenus, split pane, scrollbar area and control densities.
- Desktop tools: context menu areas, adaptive navigation, speed search (with `camoMatch` and highlighted text), document
  tabs, resizable, reorderable and hideable table columns, a command palette and a dock layout with tool windows.
- The skin's drawn scrollbar inside data tables, select lists and menus; a menu taller than the window now scrolls.
- Five skins: Minimal, Material, Cupertino (Classic and Liquid Glass), Fluent (Solid, Acrylic, Mica) and Carbon.
- `@srctool/camouflage-charts`: sparkline, line, area, bar, pie and donut with a table fallback.
- Server rendering with hydration, typings for React and Vue, Custom Elements Manifests.

### Known gaps

- See [docs/parity.md](docs/parity.md) (what Kotlin and Flutter have that the web does not) and
  [docs/server-rendering.md](docs/server-rendering.md).
