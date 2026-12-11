import { queryOptions, type QueryClient, type QueryKey } from "@tanstack/react-query";
import { api } from "./api-client";
import type { listCalendarEvents } from "./calendar-events";
import type { DateRange } from "./calendar-view";
import { StoreArea } from "./store-area";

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

/** The range a stored copy holds, read back from its key (see calendarEventsQuery). */
function rangeOf(queryKey: QueryKey) {
  return { start: new Date(String(queryKey[1])), end: new Date(String(queryKey[2])) };
}

const byStart = (a: CalendarStoreEvent, b: CalendarStoreEvent) =>
  (a.startAt?.getTime() ?? 0) - (b.startAt?.getTime() ?? 0);

/**
 * The calendar's events in the browser's store, one stored copy per week
 * or month grid. A save shows its change here at once (put, remove) and
 * puts everything back if it fails (snapshot).
 */
export class CalendarEventStore extends StoreArea {
  constructor(queryClient: QueryClient) {
    super(queryClient, "events");
  }

  /** The event from whichever stored range holds it. */
  find(eventId: string): CalendarStoreEvent | undefined {
    for (const [, events] of this.queryClient.getQueriesData<CalendarStoreEvent[]>(this.filter)) {
      const found = events?.find((event) => event.id === eventId);
      if (found) return found;
    }
    return undefined;
  }

  /** Puts a new or changed event into each stored range its start falls in, and takes it out of the rest. */
  put(event: CalendarStoreEvent) {
    for (const [queryKey, events] of this.queryClient.getQueriesData<CalendarStoreEvent[]>(this.filter)) {
      if (!events) continue;
      const { start, end } = rangeOf(queryKey);
      const others = events.filter((stored) => stored.id !== event.id);
      const fits = event.startAt !== null && event.startAt >= start && event.startAt < end;
      this.queryClient.setQueryData(queryKey, fits ? [...others, event].sort(byStart) : others);
    }
  }

  remove(eventId: string) {
    this.queryClient.setQueriesData<CalendarStoreEvent[]>(this.filter, (events) =>
      events?.filter((event) => event.id !== eventId),
    );
  }
}
