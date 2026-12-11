import { describe, expect, it } from "vitest";
import { withRollback } from "@/test/withRollback";
import { getCalendarEvent } from "@/lib/calendar-events";
import { saveCalendarEventEdit, saveNewCalendarEvent } from "@/lib/calendar-event-saves";
import { createPostIt, listPostIts } from "@/lib/post-its";
import { setUserTimezone } from "@/lib/user-settings";

const USER = "test-user-1";
const NEW_ID = "6f1c2a4e-8b3d-4e5f-9a7b-1c2d3e4f5a6b";

describe("saveNewCalendarEvent", () => {
  it("stores times picked in another zone on the user's own clock, remembering that zone", async () => {
    await withRollback(async (tx) => {
      await setUserTimezone(tx, { userId: USER, timezone: "America/Denver" });

      const event = await saveNewCalendarEvent(tx, {
        userId: USER,
        input: { title: "Call Mom", startAt: "2026-12-09T09:00:00Z", timeZone: "America/Chicago" },
      });

      // 9:00 in Chicago is 8:00 in Denver.
      expect(event.startAt).toEqual(new Date("2026-12-09T08:00:00Z"));
      expect(event.timeZone).toBe("America/Chicago");
    });
  });

  it("keeps an all-day event's date as it is, whatever zone was picked", async () => {
    await withRollback(async (tx) => {
      await setUserTimezone(tx, { userId: USER, timezone: "America/Denver" });

      const event = await saveNewCalendarEvent(tx, {
        userId: USER,
        input: { title: "Holiday", startAt: "2026-12-24T00:00:00Z", isAllDay: true, timeZone: "Asia/Tokyo" },
      });

      expect(event.startAt).toEqual(new Date("2026-12-24T00:00:00Z"));
      expect(event.timeZone).toBeNull();
    });
  });

  it("uses the id the browser chose, and saving it again (a retry) doesn't make a second event", async () => {
    await withRollback(async (tx) => {
      const params = { userId: USER, id: NEW_ID, input: { title: "Dentist", startAt: "2026-12-10T15:00:00Z" } };

      const first = await saveNewCalendarEvent(tx, params);
      const again = await saveNewCalendarEvent(tx, params);

      expect(first.id).toBe(NEW_ID);
      expect(again.id).toBe(NEW_ID);
      expect(await tx.calendarEvent.count({ where: { userId: USER, title: "Dentist" } })).toBe(1);
    });
  });

  it("takes a post-it dropped on the calendar off the board", async () => {
    await withRollback(async (tx) => {
      const postIt = await createPostIt(tx, { userId: USER, text: "Book flights" });

      await saveNewCalendarEvent(tx, {
        userId: USER,
        input: { title: "Book flights", startAt: "2026-12-11T10:00:00Z" },
        postItId: postIt.id,
      });

      expect((await listPostIts(tx, USER)).map((p) => p.id)).not.toContain(postIt.id);
    });
  });
});

describe("saveCalendarEventEdit", () => {
  it("replaces the event's details, converting the times like a new event", async () => {
    await withRollback(async (tx) => {
      await setUserTimezone(tx, { userId: USER, timezone: "America/Denver" });
      const event = await saveNewCalendarEvent(tx, {
        userId: USER,
        input: { title: "Gym", startAt: "2026-12-09T07:00:00Z", location: "Downtown" },
      });

      await saveCalendarEventEdit(tx, {
        userId: USER,
        eventId: event.id,
        input: { title: "Gym class", startAt: "2026-12-09T09:00:00Z", timeZone: "America/Chicago" },
      });

      const saved = await getCalendarEvent(tx, { userId: USER, eventId: event.id });
      expect(saved).toMatchObject({
        title: "Gym class",
        startAt: new Date("2026-12-09T08:00:00Z"),
        location: null,
        timeZone: "America/Chicago",
      });
    });
  });

  it("answers null for another user's event, leaving it alone", async () => {
    await withRollback(async (tx) => {
      const event = await saveNewCalendarEvent(tx, {
        userId: "test-user-2",
        input: { title: "Theirs", startAt: "2026-12-09T07:00:00Z" },
      });

      const result = await saveCalendarEventEdit(tx, {
        userId: USER,
        eventId: event.id,
        input: { title: "Mine now", startAt: "2026-12-09T07:00:00Z" },
      });

      expect(result).toBeNull();
      expect((await getCalendarEvent(tx, { userId: "test-user-2", eventId: event.id }))?.title).toBe("Theirs");
    });
  });
});
