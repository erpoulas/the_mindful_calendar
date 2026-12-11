"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { redrawPageAction } from "@/app/actions/redraw-page";

/**
 * Redraws the server-drawn page (sidebar totals, post-its, synced events).
 *
 * Under a popup, router.refresh() asks for the page like a click would, so
 * src/app/dashboard/default.tsx sends no calendar. That's fine when the
 * calendar came from a click (the browser refetches it from /dashboard), but
 * after a full load on the popup's address it blanks the calendar. A server
 * action's answer always includes it (see shouldDrawCalendarUnderPopup).
 */
export function useRedrawPage() {
  const router = useRouter();
  return useCallback(() => {
    if (window.location.pathname.startsWith("/dashboard/")) void redrawPageAction();
    else router.refresh();
  }, [router]);
}
