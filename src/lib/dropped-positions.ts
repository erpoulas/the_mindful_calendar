// Where post-its and panels were just dropped by drag-and-drop, shown on
// screen right away while the server saves the change. Once the server's
// fresh page arrives these are thrown away, so the saved data always wins.
// (A dropped event moves in the browser's store instead; see useMoveEvent.)

export type DroppedPositions = {
  /** Post-it ids in their new order, or null when none were reordered. */
  postItOrder: string[] | null;
  /** Visible panel keys in their new order, or null when none were reordered. */
  panelOrder: string[] | null;
};

export const noDroppedPositions: DroppedPositions = {
  postItOrder: null,
  panelOrder: null,
};

/**
 * Sorts items into `order` (a list of ids). Items missing from `order` keep
 * their place after the ordered ones, so a stale order never hides anything.
 */
export function sortByOrder<T>(items: T[], order: string[] | null, idOf: (item: T) => string): T[] {
  if (!order) return items;
  const position = new Map(order.map((id, index) => [id, index]));
  const rank = (item: T) => position.get(idOf(item)) ?? order.length;
  return [...items].sort((a, b) => rank(a) - rank(b));
}
