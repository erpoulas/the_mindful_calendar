/** Most recently opened first, then the newest, the same order the server sends (quick lists, journals). */
export function recentFirst<T extends { lastOpenedAt: Date; createdAt: Date }>(items: T[]) {
  return [...items].sort(
    (a, b) => b.lastOpenedAt.getTime() - a.lastOpenedAt.getTime() || b.createdAt.getTime() - a.createdAt.getTime(),
  );
}

/** How many tabs a popup shows before the rest move to its "More" page. */
export const RECENT_TAB_COUNT = 3;

/**
 * The tabs for a popup's named things (quick lists), given them most
 * recently opened first: the open one plus the most recent others, in the
 * order they were made, so tapping between tabs never reorders them.
 */
export function pickRecentTabs<T extends { id: string; createdAt: Date }>(recentFirst: T[], activeId: string | undefined) {
  const { tabs, hasMore } = pickTabs(recentFirst, activeId);
  return { tabs: tabs.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime()), hasMore };
}

/**
 * The first few in the order given (projects: due soonest), with the open
 * one taking the last tab when it isn't among them, so it always shows.
 */
export function pickTabs<T extends { id: string }>(ordered: T[], activeId: string | undefined) {
  const first = ordered.slice(0, RECENT_TAB_COUNT);
  const active = ordered.find((item) => item.id === activeId);
  const tabs = !active || first.includes(active) ? first : [...first.slice(0, RECENT_TAB_COUNT - 1), active];
  return { tabs, hasMore: ordered.length > RECENT_TAB_COUNT };
}
