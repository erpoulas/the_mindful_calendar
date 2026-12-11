import { getMonthGrid } from "./calendar-month";
import { getWeekRange } from "./calendar-week";

export type CalendarMode = "week" | "month";
/** What the calendar shows, as its address says (?mode=month&start=2026-12-14). */
export type CalendarParams = { mode: CalendarMode; start: string | null };
export type DateRange = { start: Date; end: Date };

const DATE_PARAM = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 24 * 60 * 60 * 1000;
// A fixed locale, so the server's first drawing matches the browser's.
const MONTH_LABEL = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

export function calendarParamsFrom(search: { get(name: string): string | null }): CalendarParams {
  const start = search.get("start");
  return {
    mode: search.get("mode") === "month" ? "month" : "week",
    start: start && DATE_PARAM.test(start) ? start : null,
  };
}

/**
 * The address's week or month on the calendar itself. While a popup is open
 * (its own address, like /dashboard/journals) the calendar under it keeps
 * what it was showing.
 */
export function keptCalendarParams(
  pathname: string,
  search: { get(name: string): string | null },
  shown: CalendarParams,
): CalendarParams {
  return pathname === "/dashboard" ? calendarParamsFrom(search) : shown;
}

export function calendarHref({ mode, start }: CalendarParams) {
  const query = new URLSearchParams();
  if (mode === "month") query.set("mode", "month");
  if (start) query.set("start", start);
  const search = query.toString();
  return search ? `/dashboard?${search}` : "/dashboard";
}

const toDateParam = (date: Date) => date.toISOString().slice(0, 10);

/** Everything the calendar needs to draw `params`, with `today` (on the user's clock) for a missing date. */
export function calendarView(params: CalendarParams, today: Date) {
  const referenceDate = params.start ? new Date(`${params.start}T00:00:00Z`) : today;
  const referenceParam = toDateParam(referenceDate);
  const asWeek: CalendarParams = { mode: "week", start: referenceParam };
  const asMonth: CalendarParams = { mode: "month", start: referenceParam };

  if (params.mode === "month") {
    const { monthStart, gridStart, gridEnd } = getMonthGrid(referenceDate);
    const monthOffset = (months: number) =>
      toDateParam(new Date(Date.UTC(monthStart.getUTCFullYear(), monthStart.getUTCMonth() + months, 1)));
    return {
      mode: params.mode,
      referenceDate,
      range: { start: gridStart, end: gridEnd },
      label: MONTH_LABEL.format(monthStart),
      previous: { mode: "month", start: monthOffset(-1) } as CalendarParams,
      next: { mode: "month", start: monthOffset(1) } as CalendarParams,
      asWeek,
      asMonth,
    };
  }

  const range = getWeekRange(referenceDate);
  return {
    mode: params.mode,
    referenceDate,
    range,
    label: MONTH_LABEL.format(range.start),
    previous: { mode: "week", start: toDateParam(new Date(range.start.getTime() - 7 * DAY_MS)) } as CalendarParams,
    next: { mode: "week", start: toDateParam(range.end) } as CalendarParams,
    asWeek,
    asMonth,
  };
}

export type CalendarView = ReturnType<typeof calendarView>;

/** What the next click could show: the previous and next week or month, and the other view of this date. */
export function rangesToPreload(view: CalendarView): DateRange[] {
  const today = view.referenceDate;
  return [view.previous, view.next, view.mode === "week" ? view.asMonth : view.asWeek].map(
    (params) => calendarView(params, today).range,
  );
}
