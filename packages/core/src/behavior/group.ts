// A group's say over its children (a radio group, tabs, progress steps), offered as context so a child applies it as it
// renders, on the server as well as in the browser. A parent that wrote its children's properties only after rendering
// would leave a server-rendered group with nothing selected. In the browser the parent still updates them as it changes.
import { ContextConsumer, ContextProvider, createContext } from "@lit/context";
import type { Context } from "@lit/context";
import type { ReactiveElement } from "lit";

/** What the nearest group tells a child. */
export interface GroupInfo {
  /** Sets on `child` what the group decides for it; a child of another kind is left alone. */
  apply(child: ReactiveElement): void;
}

const groupContext: Context<symbol, GroupInfo> = createContext<GroupInfo, symbol>(
  Symbol.for("@srctool/camouflage-core/group"),
);

/** Offers a group's say to the elements inside `host`. Call it in the constructor. */
export function provideGroup(host: ReactiveElement, apply: GroupInfo["apply"]): void {
  new ContextProvider(host, { context: groupContext, initialValue: { apply } });
}

/** Asks for the group around `host`; the returned function, called in `willUpdate`, applies its say. */
export function joinGroup(host: ReactiveElement): () => void {
  const group = new ContextConsumer(host, { context: groupContext, subscribe: true });
  return () => group.value?.apply(host);
}

/** The order each child of a group was first seen in, which is document order, on a server too. */
export class GroupOrder {
  readonly #seen = new WeakMap<ReactiveElement, number>();
  #next = 0;

  indexOf(child: ReactiveElement): number {
    let index = this.#seen.get(child);
    if (index === undefined) {
      index = this.#next++;
      this.#seen.set(child, index);
    }
    return index;
  }
}
