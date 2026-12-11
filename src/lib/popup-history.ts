// The screens visited inside an open popup, so its Back button can return
// from an inner screen to the one you came from. The browser's own history
// can't tell whether that screen was inside the popup.

export type PopupHistory = {
  /** Popup URLs in the order they were visited. */
  entries: string[];
  /** Which entry is on screen now; -1 when empty. */
  index: number;
};

export const emptyPopupHistory: PopupHistory = { entries: [], index: -1 };

/**
 * Records that the popup now shows `url`. Landing on the screen just before
 * or after the current one counts as a step back or forward (that's what
 * the buttons, or the browser's own back/forward, just did), so the later
 * screens are kept. Any other screen is a new visit: it drops the screens
 * ahead of the current one, as a browser does.
 */
export function recordVisit(history: PopupHistory, url: string): PopupHistory {
  const { entries, index } = history;
  if (entries[index] === url) return history;
  if (entries[index - 1] === url) return { entries, index: index - 1 };
  if (entries[index + 1] === url) return { entries, index: index + 1 };
  return { entries: [...entries.slice(0, index + 1), url], index: index + 1 };
}

/**
 * A screen a popup opens on top of its main one, like Edit project or the
 * page of every list: its address has a ?view=. Switching tabs isn't one.
 * The event popup's ?view= (new or edit) is its only screen.
 */
export function isInnerScreen(url: string) {
  const { pathname, searchParams } = new URL(url, "http://localhost");
  return pathname !== "/dashboard/event" && searchParams.has("view");
}

/**
 * Where Back goes: from an inner screen, the screen you came from. Null
 * means close the popup, back to the calendar.
 */
export function backTarget(history: PopupHistory): string | null {
  const current = history.entries[history.index];
  if (!current || !isInnerScreen(current) || history.index === 0) return null;
  return history.entries[history.index - 1];
}
