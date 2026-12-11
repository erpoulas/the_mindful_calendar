import { Suspense } from "react";
import { Toaster } from "sonner";
import { RememberCalendarUrl } from "./calendar-location";
import { GuidedTour } from "./guided-tour";
import { PopupHistoryProvider } from "./popup-history";
import { QueryProvider } from "./query-provider";

// `children` is the calendar (page.tsx) and `panel` is the open popup, if
// any (the @panel folder). They render side by side, so opening a popup
// only renders the popup. QueryProvider gives both one browser data store.
export default function DashboardLayout({ children, panel }: LayoutProps<"/dashboard">) {
  return (
    <QueryProvider>
      <div className="flex min-h-dvh flex-col lg:h-dvh lg:overflow-clip">
        {/* Suspense because this reads the URL's search params. */}
        <Suspense fallback={null}>
          <RememberCalendarUrl />
        </Suspense>
        {children}
        {/* Suspense because the popup history reads the URL's search params. */}
        <Suspense fallback={null}>
          <PopupHistoryProvider>{panel}</PopupHistoryProvider>
        </Suspense>
        {/* Here rather than on the calendar page, so it stays put while popups
            open and close. Suspense because it reads the URL's search params. */}
        <Suspense fallback={null}>
          <GuidedTour />
        </Suspense>
        {/* Messages such as "Couldn't move …" when a background save fails. */}
        <Toaster position="top-center" />
      </div>
    </QueryProvider>
  );
}
