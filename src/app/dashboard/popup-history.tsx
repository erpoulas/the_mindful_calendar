"use client";

import { createContext, useContext, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { backTarget, emptyPopupHistory, recordVisit, type PopupHistory } from "@/lib/popup-history";

const PopupHistoryContext = createContext<PopupHistory>(emptyPopupHistory);

/** Popups live under /dashboard/<name>; plain /dashboard means none is open. */
function historyFor(url: string, pathname: string, history: PopupHistory) {
  return pathname.startsWith("/dashboard/") ? recordVisit(history, url) : emptyPopupHistory;
}

/**
 * Remembers the screens visited inside the open popup. It sits in the
 * dashboard layout around the popup slot, so it stays mounted while you move
 * between popups, and starts over each time the popup closes.
 */
export function PopupHistoryProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const url = search ? `${pathname}?${search}` : pathname;

  const [state, setState] = useState(() => ({
    url,
    history: historyFor(url, pathname, emptyPopupHistory),
  }));

  // Updating state during render when the URL changes, rather than in an
  // effect, means the buttons never show a stale history for a frame.
  let { history } = state;
  if (state.url !== url) {
    history = historyFor(url, pathname, history);
    setState({ url, history });
  }

  return <PopupHistoryContext.Provider value={history}>{children}</PopupHistoryContext.Provider>;
}

/**
 * The popup header's one Back button (there's no separate ✕): it closes the
 * popup, except on an inner screen, where it returns to the screen you came
 * from (see backTarget).
 */
export function PopupBackButton({ onClose }: { onClose: () => void }) {
  const history = useContext(PopupHistoryContext);
  const router = useRouter();
  const target = backTarget(history);

  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      aria-label="Back"
      title="Back"
      onClick={() => (target ? router.push(target) : onClose())}
      // A round outline in the popup's own ink, see-through so it sits on any
      // art; an invisible 6px border makes the tap area about 44px.
      className="relative rounded-full border-current bg-transparent after:absolute after:-inset-1.5"
    >
      <ChevronLeft aria-hidden />
    </Button>
  );
}
