/** Moves the item at `from` to position `to`; the same array when nothing moves. */
export function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (from === to || !(from in list) || !(to in list)) return list
  const next = [...list]
  next.splice(to, 0, ...next.splice(from, 1))
  return next
}
