"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { calendarEventsQuery, type CalendarStoreEvent } from "@/lib/calendar-store";
import {
  calendarView,
  keptCalendarParams,
  rangesToPreload,
  type CalendarParams,
  type CalendarView,
} from "@/lib/calendar-view";
import type { listJournalSchedules } from "@/lib/journal-schedules";
import { journalTimeOccurrences, toJournalTimeSchedule } from "@/lib/journal-time";

type JournalScheduleRow = Awaited<ReturnType<typeof listJournalSchedules>>[number];

type CalendarContextValue = {
  view: CalendarView;
  /** The saved events in the view's range, from the browser's store. */
  events: CalendarStoreEvent[];
  /** Each journal's scheduled writing times in the view's range. */
  journalTimes: ReturnType<typeof journalTimeOccurrences>;
  timeZone: string;
  /** Changes when an event or journal time on screen changes (tells Google sync to send it). */
  eventsVersion: string;
};

const CalendarContext = createContext<CalendarContextValue | null>(null);

/** The week or month on screen and its events. Use inside CalendarProvider. */
export function useCalendar() {
  const calendar = useContext(CalendarContext);
  if (!calendar) throw new Error("useCalendar needs a CalendarProvider around it");
  return calendar;
}

/**
 * Gives the calendar its week or month (from the address, kept while a
 * popup is open) and that range's events from the browser's store, and
 * preloads the ranges the next click could show.
 */
export function CalendarProvider({
  initialParams,
  today,
  timeZone,
  journalSchedules,
  renderedAt,
  children,
}: {
  /** What the server drew, so the first drawing in the browser matches it. */
  initialParams: CalendarParams;
  /** Today on the user's clock. */
  today: Date;
  timeZone: string;
  journalSchedules: JournalScheduleRow[];
  /** When the server drew the page; a newer one means a save may have changed events anywhere. */
  renderedAt: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const search = useSearchParams();
  const [shown, setShown] = useState(initialParams);
  const params = keptCalendarParams(pathname, search, shown);
  if (params.mode !== shown.mode || params.start !== shown.start) setShown(params);

  const view = useMemo(() => calendarView(params, today), [params.mode, params.start, today]); // eslint-disable-line react-hooks/exhaustive-deps
  const { data: events = [] } = useQuery(calendarEventsQuery(view.range));

  const queryClient = useQueryClient();
  useEffect(() => {
    for (const range of rangesToPreload(view)) void queryClient.prefetchQuery(calendarEventsQuery(range));
  }, [queryClient, view]);

  // The server drew the page again (after a save made elsewhere, like a
  // popup's), so any stored range may be out of date: reload each when next shown.
  const firstRenderedAt = useRef(renderedAt);
  useEffect(() => {
    if (renderedAt === firstRenderedAt.current) return;
    void queryClient.invalidateQueries({ queryKey: ["events"], refetchType: "none" });
  }, [queryClient, renderedAt]);

  const journalTimes = useMemo(
    () =>
      journalTimeOccurrences(
        journalSchedules.map((schedule) => toJournalTimeSchedule(schedule, timeZone)),
        view.range,
      ),
    [journalSchedules, timeZone, view.range],
  );

  const latestEdit = Math.max(
    0,
    ...events.map((event) => event.updatedAt.getTime()),
    ...journalSchedules.map((schedule) => schedule.updatedAt.getTime()),
  );
  const eventsVersion = `${events.length}-${journalSchedules.length}-${latestEdit}`;

  return (
    <CalendarContext.Provider value={{ view, events, journalTimes, timeZone, eventsVersion }}>
      {children}
    </CalendarContext.Provider>
  );
}
