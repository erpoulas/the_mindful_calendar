import { queryOptions, type QueryClient, type QueryKey } from "@tanstack/react-query";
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

const EVENTS_AREA = { queryKey: ["events"] };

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
export class CalendarEventStore {
  constructor(private readonly queryClient: QueryClient) {}

  /** The event from whichever stored range holds it. */
  find(eventId: string): CalendarStoreEvent | undefined {
    for (const [, events] of this.queryClient.getQueriesData<CalendarStoreEvent[]>(EVENTS_AREA)) {
      const found = events?.find((event) => event.id === eventId);
      if (found) return found;
    }
    return undefined;
  }

  /** Puts a new or changed event into each stored range its start falls in, and takes it out of the rest. */
  put(event: CalendarStoreEvent) {
    for (const [queryKey, events] of this.queryClient.getQueriesData<CalendarStoreEvent[]>(EVENTS_AREA)) {
      if (!events) continue;
      const { start, end } = rangeOf(queryKey);
      const others = events.filter((stored) => stored.id !== event.id);
      const fits = event.startAt !== null && event.startAt >= start && event.startAt < end;
      this.queryClient.setQueryData(queryKey, fits ? [...others, event].sort(byStart) : others);
    }
  }

  remove(eventId: string) {
    this.queryClient.setQueriesData<CalendarStoreEvent[]>(EVENTS_AREA, (events) =>
      events?.filter((event) => event.id !== eventId),
    );
  }

  /** Stops loads on their way, so an answer sent before a change can't wipe it off the screen. */
  async stopLoads() {
    await this.queryClient.cancelQueries(EVENTS_AREA);
  }

  /** Copies every stored range; calling the result puts them all back. */
  snapshot(): () => void {
    const copies = this.queryClient.getQueriesData<CalendarStoreEvent[]>(EVENTS_AREA);
    return () => {
      for (const [queryKey, events] of copies) this.queryClient.setQueryData(queryKey, events);
    };
  }

  /** Reloads the ranges on screen (and the rest when next shown), to match what the server saved. */
  async refresh() {
    await this.queryClient.invalidateQueries(EVENTS_AREA);
  }
}
