// The order of document tabs as pure functions: pinned documents come first, and each group keeps its own order.

/** The documents' ids as shown: `order` first (ids it does not name follow as given), pinned before the rest. */
export function arrangeDocuments(
  ids: readonly string[],
  order: readonly string[],
  pinned: ReadonlySet<string>,
): string[] {
  const present = new Set(ids);
  const known = order.filter((id) => present.has(id));
  const named = new Set(known);
  const all = [...known, ...ids.filter((id) => !named.has(id))];
  return [...all.filter((id) => pinned.has(id)), ...all.filter((id) => !pinned.has(id))];
}

/** `arranged` with `id` at place `to`, kept inside its group: a pinned tab stays among the pinned ones. */
export function moveDocument(
  arranged: readonly string[],
  id: string,
  to: number,
  pinned: ReadonlySet<string>,
): string[] {
  const from = arranged.indexOf(id);
  if (from < 0) return [...arranged];
  const count = arranged.filter((d) => pinned.has(d)).length;
  const [low, high] = pinned.has(id) ? [0, count - 1] : [count, arranged.length - 1];
  const next = arranged.filter((d) => d !== id);
  next.splice(Math.min(Math.max(to, low), high), 0, id);
  return next;
}
