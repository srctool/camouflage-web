# Server rendering

Every scenario of `scenarios/scenarios.json` is rendered on a server and hydrated under all five skins by
`apps/ssr-sample` (and one of each component by `apps/next-sample`): shadow roots are in the HTML, hydration raises no
error, and the page looks the same before and after, except for what only a browser can know.

## How to set it up

On the client, hydration support first, then the skins, then the elements:

```js
import "@lit-labs/ssr-client/lit-element-hydrate-support.js";
import "@srctool/camouflage-skin-minimal/register";
import "@srctool/camouflage-core/define";
```

Bundle it as **one file**, or make sure Lit cannot load before the hydration support.

## What a server cannot draw

| What                                                                                   | Why                                       | What to do                       |
| -------------------------------------------------------------------------------------- | ----------------------------------------- | -------------------------------- |
| Anything in the top layer (open menus, popovers, dialogs, sheets, snackbars, tooltips) | opening needs script                      |                                  |
| Data given as a property (a table's rows, a tree's nodes, chart data as objects)       | properties don't reach a server           | charts also take JSON attributes |
| A multiline field's text                                                               | a `<textarea>`'s value is set by script   |                                  |
| A select's chosen label                                                                | it is read from the options               | set `selected-label`             |
| A top bar with `title-content`                                                         | the drawn title shows too until hydration |                                  |
| A breadcrumb                                                                           | the trail is read from its children       |                                  |
| A carousel's controls and dots, a toolbar's overflow menu, an avatar group's "+N"      | they count children or measure            |                                  |
| A scrollbar's thumb, a chart's label thinning                                          | measured                                  |                                  |
| A dock layout's tool windows                                                           | they are read from its children           |                                  |
| Adaptive navigation at the window's real size                                          | a server doesn't know it: it draws a rail | set the provider's `window-size` |
| A slotted image that loads or fails                                                    | only the browser tries it                 |                                  |

Capabilities that only script can tell (SVG refraction, a window material) are applied after hydration. A mouse or
trackpad and a backdrop that may be blurred are read by CSS, so the first paint already has them.
