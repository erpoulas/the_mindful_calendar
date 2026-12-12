import Link from "next/link";
import { cookies } from "next/headers";
import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { logout } from "@/app/actions/auth";
import { Button, buttonVariants } from "@/components/ui/button";
import { readAccountDetails } from "@/lib/account-details";
import { getCurrentUserId, isDemoUser } from "@/lib/auth";
import { readAffirmationsBoard } from "@/lib/affirmations-board";
import { affirmationsQuery } from "@/lib/affirmations-store";
import { readDopamineMenu } from "@/lib/dopamine-menu-board";
import { dopamineMenuQuery } from "@/lib/dopamine-menu-store";
import { intentionsQuery } from "@/lib/intentions-store";
import { journalsQuery } from "@/lib/journals-store";
import { postItsQuery } from "@/lib/post-its-store";
import { readProjectsBoard } from "@/lib/projects-board";
import { projectSessionsQuery, projectsQuery } from "@/lib/projects-store";
import { quickListsQuery } from "@/lib/quick-lists-store";
import { accountQuery, settingsQuery } from "@/lib/settings-store";
import { calendarEventsQuery } from "@/lib/calendar-store";
import { calendarParamsFrom, calendarView } from "@/lib/calendar-view";
import { getWeekRange } from "@/lib/calendar-week";
import { sortPanelKeys } from "@/lib/dashboard-preferences";
import { db } from "@/lib/db";
import { dashboardRoutes } from "@/lib/dashboard-routes";
import { isGoogleCalendarConfigured } from "@/lib/google-calendar";
import { getGoogleConnection } from "@/lib/google-connections";
import {
  storedCalendarEvents,
  storedDashboardPreferences,
  storedIntentions,
  storedJournals,
  storedJournalSchedules,
  storedProjectSessions,
  storedQuickListsWithItems,
  storedPostIts,
  storedSettings,
  storedWeeklyReviewStats,
} from "@/lib/stored-reads";
import { makeQueryClient } from "@/lib/query-client";
import { toWallClockDate } from "@/lib/wall-clock";
import { Calendar } from "./calendar";
import { CalendarDndProvider } from "./calendar-dnd";
import { CalendarProvider } from "./calendar-provider";
import { DashboardShell } from "./dashboard-shell";
import { GOOGLE_BANNER_DISMISSED_COOKIE, GoogleConnectBanner } from "./google-connect-banner";
import { PanelCustomizerControls, PanelList, SortablePanel } from "./panel-customizer";
import { PostItColumn, PostItsPopOut } from "./post-it-column";
import { SaveBrowserTimezone } from "./save-browser-timezone";
import {
  AffirmationPanel,
  DESKTOP_ICON_PANEL_KEYS,
  DopaminePanel,
  IntentionBreakdownPanel,
  JournalPanel,
  ProjectsPanel,
  QuickListPanel,
  WeeklyReviewPanel,
} from "./panels";

export default async function DashboardPage({
  searchParams,
}: PageProps<"/dashboard">) {
  const search = await searchParams;
  const userId = await getCurrentUserId();
  // A /demo visitor's throwaway account (see src/lib/demo.ts).
  const demo = await isDemoUser();
  const initialParams = calendarParamsFrom({
    get: (name) => (typeof search[name] === "string" ? (search[name] as string) : null),
  });

  // Started before waiting on the timezone below, since they don't need it,
  // so the timezone lookup doesn't add a trip to the database in front of
  // them. The empty catch only stops an early failure from counting as
  // "unhandled" while the timezone loads; awaiting it below still throws.
  const timezoneFreeQueries = Promise.all([
    storedDashboardPreferences(userId),
    storedPostIts(userId),
    getGoogleConnection(db, userId),
    cookies(),
    storedJournalSchedules(userId),
    storedQuickListsWithItems(userId),
    readDopamineMenu(userId),
    storedIntentions(userId),
    storedProjectSessions(userId),
    // Only the Journals popup needs it, and it loads the list itself if
    // this fails, so a failure here mustn't break the whole dashboard.
    storedJournals(userId).catch((error) => {
      console.error("Couldn't read the journals list", error);
      return null;
    }),
  ]);
  timezoneFreeQueries.catch(() => {});

  // Events are stored as wall-clock times, so "today" must be today in the
  // user's saved timezone, not in UTC. With none saved yet, the browser's
  // zone is saved on first load (SaveBrowserTimezone) and the page re-renders.
  // One read gives both the timezone and the calendar display settings.
  const { timezone: savedTimeZone, ...displaySettings } = await storedSettings(userId);
  const timeZone = savedTimeZone ?? "UTC";
  const now = new Date();
  const today = toWallClockDate(now, timeZone);
  const { range } = calendarView(initialParams, today);

  // Every query at once: each query waited on in turn would add its own trip
  // to the database to every page load.
  const [
    affirmations,
    projects,
    reviewStats,
    events,
    [{ hiddenPanels, panelOrder }, postIts, googleConnection, cookieStore, journalSchedules, quickLists, dopamineMenu, intentions, projectSessions, journals],
  ] = await Promise.all([
    readAffirmationsBoard(userId, timeZone),
    readProjectsBoard(userId, { timezone: savedTimeZone, use24HourClock: displaySettings.use24HourClock }),
    // Always this week's (the panels say "this week"), whichever week is on
    // screen. Also holds the intention breakdown, so it isn't fetched twice.
    storedWeeklyReviewStats(userId, getWeekRange(today).start),
    storedCalendarEvents(userId, range.start, range.end),
    timezoneFreeQueries,
  ]);

  // These go into the browser's store with the page, so the calendar and
  // the popups on the store draw at once (and a redraw after a save brings
  // fresh copies); the calendar loads other weeks itself (CalendarProvider).
  const store = makeQueryClient();
  store.setQueryData(calendarEventsQuery(range).queryKey, events);
  store.setQueryData(affirmationsQuery.queryKey, affirmations);
  store.setQueryData(quickListsQuery.queryKey, quickLists);
  store.setQueryData(dopamineMenuQuery.queryKey, dopamineMenu);
  store.setQueryData(intentionsQuery.queryKey, intentions);
  store.setQueryData(projectsQuery.queryKey, projects);
  store.setQueryData(projectSessionsQuery.queryKey, projectSessions);
  store.setQueryData(postItsQuery.queryKey, postIts);
  // Just the list: each journal's pages load when it's opened.
  if (journals) store.setQueryData(journalsQuery.queryKey, journals);
  store.setQueryData(settingsQuery.queryKey, { timezone: savedTimeZone, ...displaySettings });
  store.setQueryData(
    accountQuery.queryKey,
    await readAccountDetails(userId, { demo, googleConnected: googleConnection !== null }),
  );

  // Only nudge when connecting would actually work (the Google env vars are
  // set) and the user hasn't already closed the banner.
  const showGoogleBanner =
    !demo &&
    googleConnection === null &&
    isGoogleCalendarConfigured() &&
    !cookieStore.has(GOOGLE_BANNER_DISMISSED_COOKIE);

  const affirmationPanel = <AffirmationPanel />;
  const panelComponents: Record<string, React.ReactNode> = {
    affirmation: affirmationPanel,
    projects: <ProjectsPanel />,
    quicklist: <QuickListPanel />,
    journal: <JournalPanel />,
    dopamine: <DopaminePanel />,
    breakdown: <IntentionBreakdownPanel breakdown={reviewStats.intentionBreakdown} />,
    review: <WeeklyReviewPanel stats={reviewStats} />,
  };
  const orderedPanelKeys = sortPanelKeys(Object.keys(panelComponents), panelOrder);
  const visiblePanelKeys = orderedPanelKeys.filter((key) => !hiddenPanels.includes(key));


  return (
    <div className="flex w-full flex-1 flex-col overflow-x-clip lg:h-full lg:min-h-0 lg:overflow-clip">
      {savedTimeZone === null && <SaveBrowserTimezone />}
      {showGoogleBanner && <GoogleConnectBanner />}
      <div className="flex shrink-0 items-center justify-end gap-2 border-b p-3 lg:p-4 lg:pb-3">
        {demo && (
          <p className="mr-auto text-sm text-muted-foreground">
            {/* Shorter on phones, where the top bar is narrow. */}
            <span className="sm:hidden">Demo · </span>
            <span className="hidden sm:inline">You&apos;re trying the demo: changes are deleted after a day. </span>
            <Link href="/signup" className="underline">
              Sign up
            </Link>
            <span className="hidden sm:inline"> to keep your own plans.</span>
          </p>
        )}
        <Link
          href={dashboardRoutes.account()}
          prefetch
          data-tour="account-settings"
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          Account settings
        </Link>
        <form action={logout}>
          <Button type="submit" variant="outline" size="sm">
            {demo ? "Leave demo" : "Log out"}
          </Button>
        </form>
      </div>

      <HydrationBoundary state={dehydrate(store)}>
        <CalendarProvider
          initialParams={initialParams}
          today={today}
          timeZone={timeZone}
          journalSchedules={journalSchedules}
          renderedAt={now.getTime()}
        >
          <CalendarDndProvider
            panelKeys={visiblePanelKeys}
            hiddenPanels={hiddenPanels}
          >
            <DashboardShell
              sidebar={
                <PanelList panelKeys={visiblePanelKeys}>
                  {visiblePanelKeys.map((key) => (
                    <SortablePanel
                      key={key}
                      panelKey={key}
                      isDesktopIcon={DESKTOP_ICON_PANEL_KEYS.includes(key)}
                      // Phones show today's affirmation above the calendar instead.
                      className={key === "affirmation" ? "max-lg:hidden" : ""}
                    >
                      {panelComponents[key]}
                    </SortablePanel>
                  ))}
                </PanelList>
              }
              phoneTop={visiblePanelKeys.includes("affirmation") ? affirmationPanel : undefined}
              postIts={<PostItColumn capped />}
            >
              <div className="isolate relative flex h-[85svh] flex-col overflow-clip rounded lg:h-auto lg:min-h-0 lg:flex-1">
                <Calendar googleConnected={googleConnection !== null} />

                <div className="relative z-10 mx-2 mb-2 shrink-0 lg:mx-4">
                  <PanelCustomizerControls hiddenPanels={hiddenPanels} />
                </div>
              </div>
            </DashboardShell>

            {/* The "+N more" post-its pop-out (?panel=postits) is the one popup
                that stays on this page instead of getting its own route under
                @panel: it must sit inside CalendarDndProvider so its post-its
                can still be dragged onto the calendar. dnd-kit's DndContext is
                a React context, so it must be an ancestor in the element tree
                even though the Drawer's own content renders through a portal. */}
            <PostItsPopOut />
          </CalendarDndProvider>
        </CalendarProvider>
      </HydrationBoundary>
    </div>
  );
}
