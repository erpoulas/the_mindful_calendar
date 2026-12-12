"use client";

import Image from "next/image";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { buttonVariants } from "@/components/ui/button";
import type { CalendarStoreEvent } from "@/lib/calendar-store";
import type { CalendarParams } from "@/lib/calendar-view";
import { calendarEventHref, dashboardRoutes } from "@/lib/dashboard-routes";
import { buildHourLabelColumns } from "@/lib/hour-labels";
import { eventColor } from "@/lib/intention-colors";
import { settingsQuery } from "@/lib/settings-store";
import { CalendarLink } from "./calendar-link";
import { useCalendar } from "./calendar-provider";
import { GoogleCalendarSync } from "./google-calendar-sync";
import { MonthGrid } from "./month-grid";
import { TimeGrid, type TimeGridEvent } from "./time-grid";

function toTimeGridEvent(event: CalendarStoreEvent): TimeGridEvent {
  return {
    id: event.id,
    title: event.title,
    startAt: event.startAt!,
    endAt: event.endAt,
    color: eventColor(event.intentions),
    href: calendarEventHref(event),
  };
}

/** The saved events a drag can move: timed ones, not all-day ones. */
export function movableEvents(events: CalendarStoreEvent[]): TimeGridEvent[] {
  return events.filter((event) => event.startAt && !event.isAllDay).map(toTimeGridEvent);
}

/**
 * The calendar's heading, week/month switch, arrows and grid, drawn from
 * the store (see CalendarProvider). Also keeps Google Calendar in sync.
 */
export function Calendar({ googleConnected }: { googleConnected: boolean }) {
  const { view, events, journalTimes, timeZone, eventsVersion } = useCalendar();
  // From the store, so a change in Account settings shows at once.
  const { extraTimezones = [], use24HourClock = false } = useQuery(settingsQuery).data ?? {};
  const isMonth = view.mode === "month";
  const today: CalendarParams = { mode: view.mode, start: null };

  let body: React.ReactNode;
  if (isMonth) {
    const monthEvents = [
      ...events.map((event) => ({ ...event, href: calendarEventHref(event) })),
      ...journalTimes.map((time) => ({
        id: time.id,
        title: time.title,
        startAt: time.startAt,
        intentions: [],
        href: dashboardRoutes.journals(time.journalId),
      })),
    ].sort((a, b) => (a.startAt?.getTime() ?? 0) - (b.startAt?.getTime() ?? 0));
    body = <MonthGrid referenceDate={view.referenceDate} events={monthEvents} />;
  } else {
    const dated = events.filter((event) => event.startAt);
    // Journal times open their journal and can't be dragged (see TimeGridEvent).
    const journalTimeEvents = journalTimes.map(
      (time): TimeGridEvent => ({
        id: time.id,
        title: time.title,
        startAt: time.startAt,
        endAt: time.endAt,
        color: null,
        href: dashboardRoutes.journals(time.journalId),
        movable: false,
      }),
    );
    body = (
      <TimeGrid
        weekStart={view.range.start}
        events={[...movableEvents(events), ...journalTimeEvents]}
        allDayEvents={dated.filter((event) => event.isAllDay).map(toTimeGridEvent)}
        hourLabelColumns={buildHourLabelColumns({
          day: view.range.start,
          timeZone,
          extraTimeZones: extraTimezones,
          use24HourClock,
        })}
      />
    );
  }

  return (
    <>
      {googleConnected && (
        <GoogleCalendarSync
          start={view.range.start.toISOString()}
          end={view.range.end.toISOString()}
          eventsVersion={eventsVersion}
        />
      )}
      <div className="relative z-10 flex shrink-0 flex-wrap items-center justify-between gap-2 p-2 pb-2 lg:p-4 lg:pb-2">
        <h1 className="flex items-center gap-2 font-heading text-3xl tracking-wide uppercase lg:text-4xl">
          {view.label}
          <Image src="/panel-art/decorative-star.png" alt="" width={20} height={20} />
          <Image src="/panel-art/decorative-star.png" alt="" width={20} height={20} />
        </h1>
        <div className="flex gap-2">
          <div className="flex overflow-hidden rounded border border-border text-sm">
            <CalendarLink
              params={view.asWeek}
              className={`px-3 py-1 ${isMonth ? "hover:bg-accent" : "bg-primary text-primary-foreground"}`}
            >
              Week
            </CalendarLink>
            <CalendarLink
              params={view.asMonth}
              className={`px-3 py-1 ${isMonth ? "bg-primary text-primary-foreground" : "hover:bg-accent"}`}
            >
              Month
            </CalendarLink>
          </div>
          <Link href={dashboardRoutes.newEvent()} prefetch data-tour="new-event" className={buttonVariants()}>
            New event
          </Link>
        </div>
      </div>

      <div className="relative z-10 flex shrink-0 items-center justify-between px-2 pb-3 text-sm lg:px-4">
        <CalendarLink params={view.previous} className="underline">
          ← Previous {isMonth ? "month" : "week"}
        </CalendarLink>
        {/* No date: the week or month holding today on the user's clock. */}
        <CalendarLink params={today} className={buttonVariants({ variant: "outline", size: "sm" })}>
          Today
        </CalendarLink>
        <CalendarLink params={view.next} className="underline">
          Next {isMonth ? "month" : "week"} →
        </CalendarLink>
      </div>

      {/* Neither view scrolls this box: the month fits it (each day shows
          what fits), and the week's time grid scrolls itself. */}
      <div
        data-tour="calendar"
        className="relative z-10 mx-0 mb-2 flex min-h-0 flex-1 flex-col overflow-hidden rounded border border-border lg:mx-4"
      >
        {body}
      </div>
    </>
  );
}
