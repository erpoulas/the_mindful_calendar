import { describe, expect, it, vi } from "vitest";
import { api } from "@/lib/api-client";
import { calendarEventsQuery } from "@/lib/calendar-store";

vi.mock("@/lib/api-client", () => ({ api: { get: vi.fn(async () => []) } }));

const WEEK = { start: new Date("2026-12-07T00:00:00Z"), end: new Date("2026-12-14T00:00:00Z") };

describe("calendarEventsQuery", () => {
  it("keeps each range under the events area, so a save can refresh every range at once", () => {
    expect(calendarEventsQuery(WEEK).queryKey).toEqual(["events", "2026-12-07T00:00:00.000Z", "2026-12-14T00:00:00.000Z"]);
  });

  it("loads the range from the events endpoint", async () => {
    const { queryFn } = calendarEventsQuery(WEEK);

    await (queryFn as () => Promise<unknown>)();

    expect(api.get).toHaveBeenCalledWith("/api/events", {
      start: "2026-12-07T00:00:00.000Z",
      end: "2026-12-14T00:00:00.000Z",
    });
  });
});
