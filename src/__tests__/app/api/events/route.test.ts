// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { GET, POST } from "@/app/api/events/route";
import { saveNewCalendarEvent } from "@/lib/calendar-event-saves";
import { storedCalendarEvents } from "@/lib/stored-reads";
import { forgetStoredFromRoute } from "@/lib/stored-results";

vi.mock("@/lib/auth", () => ({ findCurrentUserId: vi.fn(async () => "user-1") }));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/stored-results", () => ({ forgetStoredFromRoute: vi.fn() }));
vi.mock("@/lib/stored-reads", () => ({ storedCalendarEvents: vi.fn(async () => [{ id: "e1" }]) }));
vi.mock("@/lib/calendar-event-saves", () => ({ saveNewCalendarEvent: vi.fn(async () => ({ id: "e2" })) }));

const NEW_ID = "6f1c2a4e-8b3d-4e5f-9a7b-1c2d3e4f5a6b";
const noParams = { params: Promise.resolve({}) };
const request = (method: string, url: string, body?: unknown) =>
  new Request(`http://localhost${url}`, { method, body: body === undefined ? undefined : JSON.stringify(body) }) as unknown as NextRequest;

afterEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/events", () => {
  it("answers with the events from start up to end", async () => {
    const response = await GET(request("GET", "/api/events?start=2026-12-07T00:00:00.000Z&end=2026-12-14T00:00:00.000Z"), noParams);

    expect(await response.json()).toEqual([{ id: "e1" }]);
    expect(storedCalendarEvents).toHaveBeenCalledWith("user-1", new Date("2026-12-07T00:00:00Z"), new Date("2026-12-14T00:00:00Z"));
  });

  it("turns down a range that ends before it starts, or is longer than a month view", async () => {
    const backwards = await GET(request("GET", "/api/events?start=2026-12-14T00:00:00Z&end=2026-12-07T00:00:00Z"), noParams);
    const tooLong = await GET(request("GET", "/api/events?start=2026-01-01T00:00:00Z&end=2026-12-01T00:00:00Z"), noParams);

    expect(backwards.status).toBe(400);
    expect(tooLong.status).toBe(400);
    expect(storedCalendarEvents).not.toHaveBeenCalled();
  });
});

describe("POST /api/events", () => {
  it("saves a new event with the browser's id and the dropped post-it, then forgets what it changed", async () => {
    const response = await POST(
      request("POST", "/api/events", { id: NEW_ID, postItId: "p1", title: " Dentist ", startAt: "2026-12-10T15:00:00Z" }),
      noParams,
    );

    expect(await response.json()).toEqual({ id: "e2" });
    expect(saveNewCalendarEvent).toHaveBeenCalledWith(
      {},
      { userId: "user-1", id: NEW_ID, postItId: "p1", input: { title: "Dentist", startAt: "2026-12-10T15:00:00Z" } },
    );
    expect(forgetStoredFromRoute).toHaveBeenCalledWith("user-1", ["events", "postIts", "quickLists"]);
  });

  it("checks the fields with the event form's rules", async () => {
    const response = await POST(
      request("POST", "/api/events", { title: "", startAt: "2026-12-10T15:00:00Z", endAt: "2026-12-10T14:00:00Z" }),
      noParams,
    );

    expect(response.status).toBe(400);
    expect((await response.json()).fieldErrors).toEqual({
      title: ["Title is required"],
      endAt: ["End time must be after start time"],
    });
    expect(saveNewCalendarEvent).not.toHaveBeenCalled();
  });
});
