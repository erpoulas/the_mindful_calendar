import { describe, expect, it } from "vitest";
import { draftCalendarEvent, parseCalendarEventForm, storedEventTimes } from "@/lib/calendar-event-form";
import type { CalendarStoreEvent } from "@/lib/calendar-store";

function form(fields: Record<string, string | string[]>) {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) {
    for (const one of [value].flat()) data.append(name, one);
  }
  return data;
}

describe("parseCalendarEventForm", () => {
  it("reads the form's boxes into the event's fields, times as stored text", () => {
    const parsed = parseCalendarEventForm(
      form({
        title: " Dentist ",
        startAt: "2026-12-10T15:00",
        endAt: "",
        isAllDay: "on",
        location: "",
        projectId: "",
        intentionIds: ["i1", "i2"],
        timeZone: "America/Chicago",
      }),
    );

    expect(parsed.success && parsed.data).toEqual({
      title: "Dentist",
      startAt: "2026-12-10T15:00:00Z",
      isAllDay: true,
      intentionIds: ["i1", "i2"],
      timeZone: "America/Chicago",
    });
  });

  it("reports each field's problem", () => {
    const parsed = parseCalendarEventForm(form({ title: "", startAt: "2026-12-10T15:00", endAt: "2026-12-10T14:00" }));

    expect(parsed.success).toBe(false);
  });
});

describe("storedEventTimes", () => {
  it("moves times picked in another zone onto the user's own clock, remembering that zone", () => {
    expect(storedEventTimes({ title: "Call", startAt: "2026-12-09T09:00:00Z", timeZone: "America/Chicago" }, "America/Denver")).toEqual({
      startAt: new Date("2026-12-09T08:00:00Z"),
      endAt: undefined,
      timeZone: "America/Chicago",
    });
  });

  it("leaves all-day dates and the user's own zone alone", () => {
    expect(storedEventTimes({ title: "Trip", startAt: "2026-12-24T00:00:00Z", isAllDay: true, timeZone: "Asia/Tokyo" }, "America/Denver")).toEqual({
      startAt: new Date("2026-12-24T00:00:00Z"),
      endAt: undefined,
      timeZone: undefined,
    });
  });
});

describe("draftCalendarEvent", () => {
  const intentions = [
    { id: "health", color: "sage", createdAt: new Date("2026-01-01T00:00:00Z") },
    { id: "family", color: "flamingo", createdAt: new Date("2026-01-02T00:00:00Z") },
  ];

  it("builds the event the calendar shows while its save is on the way", () => {
    const draft = draftCalendarEvent({
      id: "new-1",
      input: { title: "Run", startAt: "2026-12-09T07:00:00Z", endAt: "2026-12-09T08:00:00Z", intentionIds: ["family"] },
      mainTimeZone: "America/Denver",
      intentions,
    });

    expect(draft).toMatchObject({
      id: "new-1",
      title: "Run",
      startAt: new Date("2026-12-09T07:00:00Z"),
      endAt: new Date("2026-12-09T08:00:00Z"),
      isAllDay: false,
      journalEntry: null,
      intentions: [{ intention: { color: "flamingo", createdAt: intentions[1].createdAt } }],
    });
  });

  it("keeps what the form doesn't change from the event being edited, like its journal entry", () => {
    const existing = { id: "e1", journalEntry: { journalId: "j1" }, createdAt: new Date("2026-11-01T00:00:00Z") } as unknown as CalendarStoreEvent;

    const draft = draftCalendarEvent({
      id: "e1",
      input: { title: "Renamed", startAt: "2026-12-09T07:00:00Z" },
      mainTimeZone: "UTC",
      intentions,
      existing,
    });

    expect(draft).toMatchObject({ title: "Renamed", journalEntry: { journalId: "j1" }, createdAt: existing.createdAt });
  });
});
