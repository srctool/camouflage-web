# Parity with Kotlin and Flutter 0.2.0

An audit for W10, against Kotlin `v0.2.0` (2026-11-21) and Flutter `0.2.0`.

**Result (updated after W10): every component Kotlin and Flutter 0.2.0 have is now on the web.** The differences below
remain. Releases stay `0.x.y-alpha.N` until `camouflage.parity` is set in the root `package.json`, which has not been
done: it is a release decision.

## What was checked

- Every component, enum value and slot in `contract/camouflage-contract.json` against the Custom Elements Manifest: the
  manifest test passes for all of them.
- The public component names of the three libraries, and the Kotlin 0.2.0 changelog.
- Screenshots are **not** compared across libraries: Kotlin and Flutter record grouped sheets per skin and don't read
  the web's `scenarios/scenarios.json`, so no scenario has a counterpart to compare with.

## Missing on the web

Nothing in the component list. The eight gaps the W10 audit found (dock layout, document tabs, command palette, speed
search, table columns, drawn scrollbars in Camouflage's own containers, context menus, adaptive navigation) are built.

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
| Drawn scrollbars            | in tables, selects and menus; a tree or paged list scrolls inside the app's `camo-scrollbar`      | inside every one         |
| Document tabs               | close and move are keys and a pointer button hidden from assistive technology                     | per-tab semantic actions |
| Table columns               | header keys and the header menu; no per-header semantic actions                                   | semantic actions         |
| Command palette             | each source returns at most `limit` rows; the list is not virtualized                             | virtualized              |
| Dock layout                 | windows stacked on an edge share it equally, with no divider between them                         | resizable stacks         |
| Speed search, adaptive nav  | strings are English; breakpoints are the provider's window size classes                           | theme strings and fields |
| Fluent dialog               | no close button                                                                                   | optional                 |

## Platform differences

| Topic             | On the web                                                                                                          |
| ----------------- | ------------------------------------------------------------------------------------------------------------------- |
| Materials         | blur wherever `backdrop-filter` works; Liquid Glass refraction in Chromium only; Mica is Solid (no window material) |
| Fonts             | never bundled; each skin names its system fonts first                                                               |
| Webviews          | tested in desktop browsers; the Tauri window was checked on macOS in W0, not on Windows or Linux                    |
| Server rendering  | some looks need a browser ([server-rendering.md](server-rendering.md))                                              |
| Safari's keyboard | plain Tab skips native buttons unless the user enables it; Option+Tab reaches them                                  |

## Follow-ups

1. Dividers between tool windows stacked on one edge (#94).
2. Theme fields and strings for speed search, document tabs and the command palette (#95).
3. Per-tab and per-header actions for assistive technology (#96).
4. Measure Liquid Glass on a mid-range device (#97).
5. Run the Tauri sample on Windows and Linux (#98).
6. A shared scenario list for the Kotlin and Flutter screenshot suites (#99).
