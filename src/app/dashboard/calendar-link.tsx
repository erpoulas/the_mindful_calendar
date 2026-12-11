"use client";

import { calendarHref, type CalendarParams } from "@/lib/calendar-view";

/** Shows another week or month at once: the address changes in the browser, with no server trip. */
export function showCalendar(params: CalendarParams) {
  window.history.pushState(null, "", calendarHref(params));
}

/**
 * A link to another week or month. Clicking it redraws the calendar from
 * the browser's store (showCalendar); opening it in a new tab still works
 * like any link.
 */
export function CalendarLink({
  params,
  ...anchorProps
}: { params: CalendarParams } & Omit<React.ComponentProps<"a">, "href" | "onClick">) {
  return (
    <a
      {...anchorProps}
      href={calendarHref(params)}
      onClick={(event) => {
        const opensElsewhere = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0;
        if (opensElsewhere) return;
        event.preventDefault();
        showCalendar(params);
      }}
    />
  );
}
