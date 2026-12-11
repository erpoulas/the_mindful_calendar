import { queryOptions } from "@tanstack/react-query";
import { api } from "./api-client";
import type { listCalendarEvents } from "./calendar-events";
import type { DateRange } from "./calendar-view";

/** An event as the calendar shows it: with its intentions' colors and, for a journal entry, its journal. */
export type CalendarStoreEvent = Awaited<ReturnType<typeof listCalendarEvents>>[number];

/** The events in one week or month grid, kept in the browser's store under the "events" area. */
export function calendarEventsQuery(range: DateRange) {
  const start = range.start.toISOString();
  const end = range.end.toISOString();
  return queryOptions({
    queryKey: ["events", start, end],
    queryFn: () => api.get<CalendarStoreEvent[]>("/api/events", { start, end }),
  });
}
