"use client";

import { calendarHref, type CalendarParams } from "@/lib/calendar-view";
import { BrowserLink, showAddress } from "./browser-link";

/** Shows another week or month at once: the address changes in the browser, with no server trip. */
export function showCalendar(params: CalendarParams) {
  showAddress(calendarHref(params));
}

/** A link to another week or month, drawn from the browser's store (see BrowserLink). */
export function CalendarLink({
  params,
  ...anchorProps
}: { params: CalendarParams } & Omit<React.ComponentProps<"a">, "href" | "onClick">) {
  return <BrowserLink {...anchorProps} href={calendarHref(params)} />;
}
