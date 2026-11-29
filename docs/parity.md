# Parity with Kotlin and Flutter 0.2.0

An audit for W10, against Kotlin `v0.2.0` (2026-11-21) and Flutter `0.2.0`.

**Result: the web library is not at parity.** Its releases stay `0.x.y-alpha.N` (the release check refuses a plain
version until `camouflage.parity` is set in the root `package.json`).

## What was checked

- Every component, enum value and slot in `contract/camouflage-contract.json` against the Custom Elements Manifest: the
  manifest test passes for all of them.
- The public component names of the three libraries, and the Kotlin 0.2.0 changelog.
- Screenshots are **not** compared across libraries: Kotlin and Flutter record grouped sheets per skin and don't read
  the web's `scenarios/scenarios.json`, so no scenario has a counterpart to compare with.

## Missing on the web

| Missing                                                                    | In Kotlin and Flutter since | Note                                                                                  |
| -------------------------------------------------------------------------- | --------------------------- | ------------------------------------------------------------------------------------- |
| Dock layout                                                                | 0.2.0                       | left out of W9's scope (a later desktop tool)                                         |
| Document tabs                                                              | 0.2.0                       | as above                                                                              |
| Command palette                                                            | 0.2.0                       | as above                                                                              |
| Speed search (tree, table, menu) and its matcher                           | 0.2.0                       | as above                                                                              |
| Resizable, hideable and reorderable table columns                          | 0.2.0                       | not in the web plan                                                                   |
| Skin-drawn scrollbars inside trees, tables, paged lists, menus and selects | 0.2.0                       | the web has `camo-scrollbar`; its own containers use the platform bar in theme colors |
| Context menus (right click)                                                | 0.1.0                       |                                                                                       |
| Adaptive navigation (bar, rail or drawer by window size)                   | 0.1.0                       | the three exist; nothing switches between them                                        |

## Smaller differences

| Where                       | Web                                                                                               | Kotlin and Flutter       |
| --------------------------- | ------------------------------------------------------------------------------------------------- | ------------------------ |
| Forms                       | native form association (`<form>`, `ElementInternals`)                                            | form field wrappers      |
| Time picker                 | number fields, or wheels under Cupertino                                                          | Material also has a dial |
| Date picker under Cupertino | the calendar                                                                                      | a date wheel             |
| Split pane                  | `camo-pane` elements; `fractions` and `snapshot()`                                                | a state object           |
| Carbon `xs` density         | 14 px control text                                                                                | 12                       |
| Density                     | also a `density` attribute on the provider                                                        | the theme's option only  |
| Colors                      | Fluent dark error text and light warning, Carbon dark error and inverse link changed for contrast | the published values     |
| Material switch             | no thumb icons                                                                                    | thumb icons              |
| Fluent dialog               | no close button                                                                                   | optional                 |

## Platform differences

| Topic             | On the web                                                                                                          |
| ----------------- | ------------------------------------------------------------------------------------------------------------------- |
| Materials         | blur wherever `backdrop-filter` works; Liquid Glass refraction in Chromium only; Mica is Solid (no window material) |
| Fonts             | never bundled; each skin names its system fonts first                                                               |
| Webviews          | tested in desktop browsers; the Tauri window was checked on macOS in W0, not on Windows or Linux                    |
| Server rendering  | some looks need a browser ([server-rendering.md](server-rendering.md))                                              |
| Safari's keyboard | plain Tab skips native buttons unless the user enables it; Option+Tab reaches them                                  |

## Follow-ups to open

1. Dock layout, document tabs, command palette and speed search (one card each, as srctool/camouflage#72 to #76).
2. Table column resizing, hiding and reordering.
3. Drawn scrollbars inside Camouflage's own scroll containers.
4. Context menus.
5. Adaptive navigation.
6. Measure Liquid Glass on a mid-range device.
7. Run the Tauri sample on Windows and Linux.
8. A shared scenario list for the Kotlin and Flutter screenshot suites.
