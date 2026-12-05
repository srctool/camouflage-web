# Changelog

All notable changes to the web packages. The format follows Keep a Changelog; versions follow Semantic Versioning, and
match Kotlin and Flutter: the web library is at parity with their `0.2.0` ([docs/parity.md](docs/parity.md)).

## [Unreleased]

## [0.2.0]: 2026-12-05 (set the date when it is tagged)

The first release: the same components, themes and skins as Kotlin and Flutter `0.2.0`, as Web Components.

### Added

- `@srctool/camouflage-core`: theme, provider, skin contract, behavior layer and the components of v0.1 as Web
  Components, plus menu submenus, split pane, scrollbar area and control densities.
- Desktop tools: context menu areas, adaptive navigation, speed search (with `camoMatch` and highlighted text), document
  tabs, resizable, reorderable and hideable table columns, a command palette and a dock layout with tool windows.
- The skin's drawn scrollbar inside data tables, select lists and menus; a menu taller than the window now scrolls.
- Five skins: Minimal, Material, Cupertino (Classic and Liquid Glass), Fluent (Solid, Acrylic, Mica) and Carbon.
- `@srctool/camouflage-charts`: sparkline, line, area, bar, pie and donut with a table fallback.
- Server rendering with hydration, typings for React and Vue, Custom Elements Manifests.

- Dividers between tool windows stacked on one dock edge; the dock snapshot keeps their shares (`weights`).
- The words of speed search, the command palette, document tabs and the data table's header menu come from the theme
  (`components.speedSearch`, `commandPalette`, `documentTabs`, `dataTable`), as plain text.
- Every document tab's menu offers Close, Pin and Move earlier or later; a table header's menu offers Move earlier or
  later, for assistive technology and the Menu key.

### Known gaps

- See [docs/parity.md](docs/parity.md) (the smaller differences from Kotlin and Flutter) and
  [docs/server-rendering.md](docs/server-rendering.md).
- Not checked on real devices: VoiceOver, NVDA and TalkBack passes ([docs/accessibility.md](docs/accessibility.md)); the
  Tauri sample on Windows and Linux; the cost of Liquid Glass on a mid-range device.
