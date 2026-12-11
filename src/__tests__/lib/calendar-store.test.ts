import { describe, expect, it, vi } from "vitest";
import { api } from "@/lib/api-client";
import { CalendarEventStore, calendarEventsQuery, type CalendarStoreEvent } from "@/lib/calendar-store";
import { makeQueryClient } from "@/lib/query-client";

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

describe("CalendarEventStore", () => {
  const NOV_30_WEEK = { start: new Date("2026-11-30T00:00:00Z"), end: new Date("2026-12-07T00:00:00Z") };
  const NOVEMBER_GRID = { start: new Date("2026-10-26T00:00:00Z"), end: new Date("2026-12-07T00:00:00Z") };
  const DECEMBER_GRID = { start: new Date("2026-11-30T00:00:00Z"), end: new Date("2027-01-04T00:00:00Z") };
  const at = (iso: string) => new Date(iso);
  const event = (id: string, startAt: string) =>
    ({ id, title: id, startAt: at(startAt), endAt: null, intentions: [], journalEntry: null }) as unknown as CalendarStoreEvent;

  function storeWith(ranges: [typeof WEEK, CalendarStoreEvent[]][]) {
    const queryClient = makeQueryClient();
    for (const [range, events] of ranges) queryClient.setQueryData(calendarEventsQuery(range).queryKey, events);
    const ids = (range: typeof WEEK) => queryClient.getQueryData(calendarEventsQuery(range).queryKey)?.map((e) => e.id);
    return { store: new CalendarEventStore(queryClient), ids };
  }

  it("finds an event in whichever stored range holds it", () => {
    const { store } = storeWith([[NOV_30_WEEK, [event("a", "2026-12-01T09:00:00Z")]]]);

    expect(store.find("a")?.id).toBe("a");
    expect(store.find("missing")).toBeUndefined();
  });

  it("puts an event into every stored range its start falls in, in time order", () => {
    const { store, ids } = storeWith([
      [NOV_30_WEEK, [event("early", "2026-12-01T08:00:00Z"), event("late", "2026-12-01T17:00:00Z")]],
      [DECEMBER_GRID, []],
      [NOVEMBER_GRID, []],
    ]);

    store.put(event("new", "2026-12-01T12:00:00Z"));

    expect(ids(NOV_30_WEEK)).toEqual(["early", "new", "late"]);
    expect(ids(DECEMBER_GRID)).toEqual(["new"]);
    expect(ids(NOVEMBER_GRID)).toEqual(["new"]);
  });

  it("moves a changed event out of the ranges it left", () => {
    const { store, ids } = storeWith([
      [NOVEMBER_GRID, [event("a", "2026-11-30T09:00:00Z")]],
      [DECEMBER_GRID, [event("a", "2026-11-30T09:00:00Z")]],
    ]);

    // Moved to January 2: still in December's grid (it runs to Jan 3), no longer in November's.
    store.put(event("a", "2027-01-02T09:00:00Z"));

    expect(ids(NOVEMBER_GRID)).toEqual([]);
    expect(ids(DECEMBER_GRID)).toEqual(["a"]);
  });

  it("removes an event from every range", () => {
    const { store, ids } = storeWith([[NOV_30_WEEK, [event("a", "2026-12-01T09:00:00Z")]], [DECEMBER_GRID, [event("a", "2026-12-01T09:00:00Z")]]]);

    store.remove("a");

    expect(ids(NOV_30_WEEK)).toEqual([]);
    expect(ids(DECEMBER_GRID)).toEqual([]);
  });

  it("puts every range back as it was, to undo a change whose save failed", () => {
    const { store, ids } = storeWith([[NOV_30_WEEK, [event("a", "2026-12-01T09:00:00Z")]]]);
    const undo = store.snapshot();

    store.remove("a");
    store.put(event("b", "2026-12-02T09:00:00Z"));
    undo();

    expect(ids(NOV_30_WEEK)).toEqual(["a"]);
  });
});
