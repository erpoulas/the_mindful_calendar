// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { DELETE, PATCH } from "@/app/api/events/[eventId]/route";
import { saveCalendarEventEdit } from "@/lib/calendar-event-saves";
import { deleteCalendarEvent } from "@/lib/calendar-events";
import { forgetStoredFromRoute } from "@/lib/stored-results";

vi.mock("@/lib/auth", () => ({ findCurrentUserId: vi.fn(async () => "user-1") }));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/stored-results", () => ({ forgetStoredFromRoute: vi.fn() }));
vi.mock("@/lib/calendar-event-saves", () => ({ saveCalendarEventEdit: vi.fn(async () => ({ id: "e1" })) }));
vi.mock("@/lib/calendar-events", () => ({ deleteCalendarEvent: vi.fn(async () => ({ id: "e1" })) }));

const forEvent = { params: Promise.resolve({ eventId: "e1" }) };
const request = (method: string, body?: unknown) =>
  new Request("http://localhost/api/events/e1", { method, body: body === undefined ? undefined : JSON.stringify(body) }) as unknown as NextRequest;

afterEach(() => {
  vi.clearAllMocks();
});

describe("PATCH /api/events/[eventId]", () => {
  it("saves the edited details and forgets the stored events", async () => {
    const response = await PATCH(request("PATCH", { title: "Gym class", startAt: "2026-12-09T09:00:00Z" }), forEvent);

    expect(response.status).toBe(200);
    expect(saveCalendarEventEdit).toHaveBeenCalledWith(
      {},
      { userId: "user-1", eventId: "e1", input: { title: "Gym class", startAt: "2026-12-09T09:00:00Z" } },
    );
    expect(forgetStoredFromRoute).toHaveBeenCalledWith("user-1", ["events"]);
  });

  it("answers 404 for an event that isn't this user's", async () => {
    vi.mocked(saveCalendarEventEdit).mockResolvedValueOnce(null);

    const response = await PATCH(request("PATCH", { title: "Gym", startAt: "2026-12-09T09:00:00Z" }), forEvent);

    expect(response.status).toBe(404);
    expect(forgetStoredFromRoute).not.toHaveBeenCalled();
  });
});

describe("DELETE /api/events/[eventId]", () => {
  it("deletes the event (and with it any journal entry on it)", async () => {
    const response = await DELETE(request("DELETE"), forEvent);

    expect(response.status).toBe(200);
    expect(deleteCalendarEvent).toHaveBeenCalledWith({}, { userId: "user-1", eventId: "e1" });
    expect(forgetStoredFromRoute).toHaveBeenCalledWith("user-1", ["events", "journals"]);
  });

  it("answers 404 when there's no such event", async () => {
    vi.mocked(deleteCalendarEvent).mockResolvedValueOnce(null);

    expect((await DELETE(request("DELETE"), forEvent)).status).toBe(404);
  });
});
