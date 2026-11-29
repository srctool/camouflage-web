# Accessibility

## Checked automatically, on every pull request

| Check                                            | Where                                      | Covers                                                                               |
| ------------------------------------------------ | ------------------------------------------ | ------------------------------------------------------------------------------------ |
| axe, no violation                                | `tests/browser/conformance.test.ts`        | every scenario, five skins, light and dark, 200% text, right to left, three browsers |
| A 48 px touch area                               | the same                                   | buttons, toggles, FABs, pressable rows and chips                                     |
| Tab reaches the component and the focus is drawn | `tests/browser/keyboard.test.ts`           | every operable component under five skins                                            |
| The focus is an outline in forced colors         | `apps/storybook/e2e/forced-colors.spec.ts` | Chromium and Firefox                                                                 |
| Reduced motion and reduced transparency          | `apps/storybook/e2e/scenarios.spec.ts`     | the material scenarios                                                               |
| Arrow keys, Escape, Enter within components      | each component's tests                     |                                                                                      |

Known exception: Cupertino keeps Apple's published colors, several below WCAG AA, so axe's contrast rule is off there
(`tests/node/theme.test.ts` lists the pairs).

## Not done: passes by hand before a stable release

These need a person and the device; none has been run on the web port yet.

- [ ] VoiceOver with Safari on macOS
- [ ] NVDA with Firefox and Chrome on Windows
- [ ] TalkBack in an Android webview
- [ ] Windows High Contrast on a real machine

For each, walk: forms (labels, errors announced), dialog and sheet (focus moves in and returns), menu and submenu,
tabs, data table (sorting, selection), tree, split pane (the value as it moves), charts (summary and per-point walk),
snackbar (announced without stealing focus).
