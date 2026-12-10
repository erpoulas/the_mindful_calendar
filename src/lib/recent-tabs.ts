/** How many tabs a popup shows before the rest move to its "More" page. */
export const RECENT_TAB_COUNT = 3;

/**
 * The tabs for a popup's named things (quick lists), given them most
 * recently opened first: the open one plus the most recent others, in the
 * order they were made, so tapping between tabs never reorders them.
 */
export function pickRecentTabs<T extends { id: string; createdAt: Date }>(recentFirst: T[], activeId: string | undefined) {
  const active = recentFirst.find((item) => item.id === activeId);
  const others = recentFirst.filter((item) => item !== active);
  const picked = [...(active ? [active] : []), ...others].slice(0, RECENT_TAB_COUNT);
  return {
    tabs: picked.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime()),
    hasMore: recentFirst.length > RECENT_TAB_COUNT,
  };
}
