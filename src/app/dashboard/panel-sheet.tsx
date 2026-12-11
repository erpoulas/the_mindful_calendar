"use client";

import { createContext, useContext, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Sheet, type PanelArt } from "@/components/ui/sheet";
import { getCalendarReturnUrl } from "./calendar-location";
import { PopupHistoryButtons } from "./popup-history";

const ClosePanel = createContext<() => void>(() => {});

/** Closes the popup this is in, at once; e.g. a form that saves in the background. */
export function useClosePanel() {
  return useContext(ClosePanel);
}

/**
 * The frame of a popup: its sheet, art, title and back/forward buttons
 * (Back on the first screen closes it). Each popup
 * route renders it in its layout.tsx, so the frame stays on screen while you
 * move between that popup's screens, and Next can prefetch it before the
 * click (the content streams in behind the route's loading.tsx).
 */
export function PanelSheet({
  open,
  title,
  titlesByView,
  hideVisibleTitle,
  size,
  backgroundImage,
  singleScreen,
  children,
}: {
  open: boolean;
  /** The title on the popup's first screen. */
  title: string;
  /** Titles for other screens, keyed by the URL's ?view= (e.g. { edit: "Edit project" }). */
  titlesByView?: Record<string, string>;
  hideVisibleTitle?: boolean;
  size?: "side" | "wide" | "center";
  backgroundImage?: PanelArt;
  /** A popup with no other screens: the header shows Back (to close) but no Forward. */
  singleScreen?: boolean;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const view = searchParams.get("view");
  const shownTitle = (view && titlesByView?.[view]) || title;

  // Closing hides the popup at once, without waiting for the calendar's
  // address to load. It's remembered per address, so a popup that stays
  // mounted (the post-its pop-out) can open again on its next visit.
  const currentUrl = `${usePathname()}?${searchParams.toString()}`;
  const [closedAtUrl, setClosedAtUrl] = useState<string | null>(null);
  const closing = closedAtUrl === currentUrl;

  function close() {
    setClosedAtUrl(currentUrl);
    // Back to the week or month that was on screen, not always today.
    router.push(getCalendarReturnUrl());
  }

  return (
    <Sheet
      open={open && !closing}
      onOpenChange={(next) => {
        if (!next) close();
      }}
      title={shownTitle}
      hideVisibleTitle={hideVisibleTitle}
      size={size}
      backgroundImage={backgroundImage}
      headerStart={<PopupHistoryButtons onClose={close} singleScreen={singleScreen} />}
    >
      <ClosePanel value={close}>{children}</ClosePanel>
    </Sheet>
  );
}
