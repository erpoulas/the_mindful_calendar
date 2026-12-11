// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { PATCH } from "@/app/api/events/[eventId]/move/route";
import { moveCalendarEvent } from "@/lib/calendar-events";
import { forgetStoredFromRoute } from "@/lib/stored-results";

vi.mock("@/lib/auth", () => ({ findCurrentUserId: vi.fn(async () => "user-1") }));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/stored-results", () => ({ forgetStoredFromRoute: vi.fn() }));
vi.mock("@/lib/calendar-events", () => ({ moveCalendarEvent: vi.fn(async () => ({ id: "e1" })) }));

const forEvent = { params: Promise.resolve({ eventId: "e1" }) };
const request = (body: unknown) =>
  new Request("http://localhost/api/events/e1/move", { method: "PATCH", body: JSON.stringify(body) }) as unknown as NextRequest;

afterEach(() => {
  vi.clearAllMocks();
});

describe("PATCH /api/events/[eventId]/move", () => {
  it("moves the event to its new times, leaving its other details alone", async () => {
    await PATCH(request({ startAt: "2026-12-09T10:00:00.000Z", endAt: "2026-12-09T11:00:00.000Z" }), forEvent);

    expect(moveCalendarEvent).toHaveBeenCalledWith(
      {},
      { userId: "user-1", eventId: "e1", startAt: new Date("2026-12-09T10:00:00Z"), endAt: new Date("2026-12-09T11:00:00Z") },
    );
    expect(forgetStoredFromRoute).toHaveBeenCalledWith("user-1", ["events"]);
  });

  it("keeps an event with no end time without one", async () => {
    await PATCH(request({ startAt: "2026-12-09T10:00:00.000Z", endAt: null }), forEvent);

    expect(moveCalendarEvent).toHaveBeenCalledWith({}, expect.objectContaining({ endAt: null }));
  });

  it("answers 404 when there's no such event, and 400 for a time that isn't one", async () => {
    vi.mocked(moveCalendarEvent).mockResolvedValueOnce(null);

    expect((await PATCH(request({ startAt: "2026-12-09T10:00:00Z", endAt: null }), forEvent)).status).toBe(404);
    expect((await PATCH(request({ startAt: "soon", endAt: null }), forEvent)).status).toBe(400);
  });
});
