// Opening a menu where the user asked for it: the pointer of a right-click, a long press, or the focused element for
// the Menu key and Shift+F10.

const LONG_PRESS = 500;
const SLOP = 10;

/** Something a menu can be placed under that is only a point; focusing it gives focus back to `restore`. */
export function pointAnchor(x: number, y: number, restore: HTMLElement | null): HTMLElement {
  return {
    getBoundingClientRect: () => new DOMRect(x, y, 0, 0),
    focus: (options?: FocusOptions) => restore?.focus(options),
  } as unknown as HTMLElement;
}

/** The focused element, through shadow roots. */
export function deepActive(): HTMLElement | null {
  let active = document.activeElement;
  while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
  return active as HTMLElement | null;
}

/** Calls `open` with the point and the event's path when a context menu is asked for on `target`. */
export function onContextRequest(
  target: HTMLElement,
  open: (x: number, y: number, path: EventTarget[]) => boolean,
): void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let start: { x: number; y: number } | null = null;
  let pressed = false;

  const cancel = (): void => {
    clearTimeout(timer);
    start = null;
  };
  // The keys have no point: the menu opens under what has focus.
  const under = (path: EventTarget[]): { x: number; y: number } => {
    const box = (path[0] as Element).getBoundingClientRect();
    return { x: box.left, y: box.bottom };
  };

  target.addEventListener("contextmenu", (event) => {
    const keys = event.clientX === 0 && event.clientY === 0;
    const at = keys ? under(event.composedPath()) : { x: event.clientX, y: event.clientY };
    cancel();
    if (open(at.x, at.y, event.composedPath())) event.preventDefault();
  });
  target.addEventListener("keydown", (event) => {
    if (event.key !== "ContextMenu" && !(event.key === "F10" && event.shiftKey)) return;
    const at = under(event.composedPath());
    // Stops the browser's own `contextmenu` for the same press.
    if (open(at.x, at.y, event.composedPath())) event.preventDefault();
  });
  // Not every touch browser fires `contextmenu` for a long press.
  target.addEventListener("pointerdown", (event) => {
    pressed = false;
    if (event.pointerType !== "touch") return;
    const path = event.composedPath();
    start = { x: event.clientX, y: event.clientY };
    timer = setTimeout(() => {
      if (start !== null) pressed = open(start.x, start.y, path);
      start = null;
    }, LONG_PRESS);
  });
  target.addEventListener("pointermove", (event) => {
    if (start !== null && Math.hypot(event.clientX - start.x, event.clientY - start.y) > SLOP)
      cancel();
  });
  target.addEventListener("pointerup", cancel);
  target.addEventListener("pointercancel", cancel);
  // The long press was the gesture: its release is not also a click on the content.
  target.addEventListener(
    "click",
    (event) => {
      if (!pressed) return;
      pressed = false;
      // Choosing an entry is a click of its own.
      if (event.composedPath().some((n) => n instanceof Element && n.slot === "items")) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    },
    true,
  );
}
