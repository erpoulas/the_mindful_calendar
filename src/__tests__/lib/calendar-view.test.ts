import { describe, expect, it } from "vitest";
import {
  calendarHref,
  calendarParamsFrom,
  calendarView,
  keptCalendarParams,
  rangesToPreload,
} from "@/lib/calendar-view";

const TODAY = new Date("2026-12-10T15:30:00Z"); // a Thursday
const search = (query: string) => new URLSearchParams(query);

describe("calendarParamsFrom", () => {
  it("reads the week or month and its date from the address", () => {
    expect(calendarParamsFrom(search("start=2026-12-14"))).toEqual({ mode: "week", start: "2026-12-14" });
    expect(calendarParamsFrom(search("mode=month&start=2027-01-01"))).toEqual({ mode: "month", start: "2027-01-01" });
    expect(calendarParamsFrom(search(""))).toEqual({ mode: "week", start: null });
  });

  it("ignores a start that isn't a date", () => {
    expect(calendarParamsFrom(search("start=soon"))).toEqual({ mode: "week", start: null });
  });
});

describe("keptCalendarParams", () => {
  const shown = { mode: "week" as const, start: "2026-12-14" };

  it("follows the address on the calendar itself", () => {
    expect(keptCalendarParams("/dashboard", search("mode=month"), shown)).toEqual({ mode: "month", start: null });
  });

  it("keeps the week on screen while a popup is open, whatever the popup's address says", () => {
    expect(keptCalendarParams("/dashboard/journals", search("id=j1"), shown)).toBe(shown);
    expect(keptCalendarParams("/dashboard/event", search("view=new&start=x"), shown)).toBe(shown);
  });
});

describe("calendarView", () => {
  it("shows the week holding today when no date is given", () => {
    const view = calendarView({ mode: "week", start: null }, TODAY);

    expect(view.range).toEqual({ start: new Date("2026-12-07T00:00:00Z"), end: new Date("2026-12-14T00:00:00Z") });
    expect(view.label).toBe("December 2026");
    expect(view.previous).toEqual({ mode: "week", start: "2026-11-30" });
    expect(view.next).toEqual({ mode: "week", start: "2026-12-14" });
  });

  it("shows a whole month's grid, padded to full weeks, with the months either side", () => {
    const view = calendarView({ mode: "month", start: "2027-01-20" }, TODAY);

    expect(view.range).toEqual({ start: new Date("2026-12-28T00:00:00Z"), end: new Date("2027-02-01T00:00:00Z") });
    expect(view.label).toBe("January 2027");
    expect(view.previous).toEqual({ mode: "month", start: "2026-12-01" });
    expect(view.next).toEqual({ mode: "month", start: "2027-02-01" });
  });

  it("switches between week and month around the same date", () => {
    const view = calendarView({ mode: "week", start: "2027-01-20" }, TODAY);

    expect(view.asWeek).toEqual({ mode: "week", start: "2027-01-20" });
    expect(view.asMonth).toEqual({ mode: "month", start: "2027-01-20" });
  });
});

describe("rangesToPreload", () => {
  it("is the weeks either side and the month around it, so the next click needs no server trip", () => {
    const ranges = rangesToPreload(calendarView({ mode: "week", start: "2026-12-10" }, TODAY));

    expect(ranges.map((range) => range.start.toISOString().slice(0, 10))).toEqual([
      "2026-11-30",
      "2026-12-14",
      "2026-11-30",
    ]);
  });
});

describe("calendarHref", () => {
  it("builds the calendar's address, leaving out what the default already means", () => {
    expect(calendarHref({ mode: "week", start: null })).toBe("/dashboard");
    expect(calendarHref({ mode: "week", start: "2026-12-14" })).toBe("/dashboard?start=2026-12-14");
    expect(calendarHref({ mode: "month", start: null })).toBe("/dashboard?mode=month");
    expect(calendarHref({ mode: "month", start: "2027-01-01" })).toBe("/dashboard?mode=month&start=2027-01-01");
  });
});
