import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { CalendarProvider, useCalendar } from "@/app/dashboard/calendar-provider";
import { api } from "@/lib/api-client";
import { calendarEventsQuery, type CalendarStoreEvent } from "@/lib/calendar-store";
import { makeQueryClient } from "@/lib/query-client";

const address = vi.hoisted(() => ({ pathname: "/dashboard", search: new URLSearchParams() }));
vi.mock("next/navigation", () => ({
  usePathname: () => address.pathname,
  useSearchParams: () => address.search,
}));
vi.mock("@/lib/api-client", () => ({ api: { get: vi.fn(async () => []) } }));

const TODAY = new Date("2026-12-10T15:00:00Z");
const THIS_WEEK = { start: new Date("2026-12-07T00:00:00Z"), end: new Date("2026-12-14T00:00:00Z") };
const NEXT_WEEK = { start: new Date("2026-12-14T00:00:00Z"), end: new Date("2026-12-21T00:00:00Z") };
const event = (id: string, title: string): CalendarStoreEvent => ({
  id,
  userId: "user-1",
  title,
  startAt: new Date("2026-12-09T09:00:00Z"),
  endAt: null,
  isAllDay: false,
  location: null,
  notes: null,
  projectId: null,
  timeZone: null,
  googleEventId: null,
  googleEtag: null,
  lastSyncedAt: null,
  createdAt: new Date("2026-12-01T00:00:00Z"),
  updatedAt: new Date("2026-12-01T00:00:00Z"),
  intentions: [],
  journalEntry: null,
});

function Shown() {
  const { view, events } = useCalendar();
  return (
    <p>
      {view.range.start.toISOString().slice(0, 10)}: {events.map((e) => e.title).join(", ") || "none"}
    </p>
  );
}

function renderCalendar(store = makeQueryClient(), renderedAt = 1) {
  const tree = (at: number) => (
    <QueryClientProvider client={store}>
      <CalendarProvider
        initialParams={{ mode: "week", start: null }}
        today={TODAY}
        timeZone="UTC"
        journalSchedules={[]}
        renderedAt={at}
      >
        <Shown />
      </CalendarProvider>
    </QueryClientProvider>
  );
  const { rerender } = render(tree(renderedAt));
  return { store, redrawFromServer: (at: number) => rerender(tree(at)) };
}

afterEach(() => {
  vi.clearAllMocks();
  address.pathname = "/dashboard";
  address.search = new URLSearchParams();
});

describe("CalendarProvider", () => {
  it("shows the address's week with its events straight from the store", () => {
    const store = makeQueryClient();
    store.setQueryData(calendarEventsQuery(THIS_WEEK).queryKey, [event("e1", "Dentist")]);

    renderCalendar(store);

    expect(screen.getByText("2026-12-07: Dentist")).toBeInTheDocument();
  });

  it("loads a week the store doesn't have yet", async () => {
    address.search = new URLSearchParams("start=2026-12-14");
    vi.mocked(api.get).mockImplementation(async (_path, query) =>
      query?.start === NEXT_WEEK.start.toISOString() ? [event("e2", "Party")] : [],
    );

    renderCalendar();

    expect(await screen.findByText("2026-12-14: Party")).toBeInTheDocument();
  });

  it("preloads the weeks either side and this month, so the next click is instant", async () => {
    renderCalendar();

    await waitFor(() => expect(api.get).toHaveBeenCalledTimes(4));
    const loadedStarts = vi.mocked(api.get).mock.calls.map(([, query]) => String(query?.start).slice(0, 10));
    expect(loadedStarts.sort()).toEqual(["2026-11-30", "2026-11-30", "2026-12-07", "2026-12-14"]);
  });

  it("keeps the week on screen while a popup is open", () => {
    address.search = new URLSearchParams("start=2026-12-14");
    const { redrawFromServer } = renderCalendar();
    expect(screen.getByText(/^2026-12-14/)).toBeInTheDocument();

    address.pathname = "/dashboard/journals";
    address.search = new URLSearchParams("id=j1");
    redrawFromServer(1);

    expect(screen.getByText(/^2026-12-14/)).toBeInTheDocument();
  });

  it("marks every stored range out of date when the server draws the page again after a save", () => {
    const store = makeQueryClient();
    store.setQueryData(calendarEventsQuery(NEXT_WEEK).queryKey, []);
    const { redrawFromServer } = renderCalendar(store, 1);

    redrawFromServer(2);

    expect(store.getQueryState(calendarEventsQuery(NEXT_WEEK).queryKey)?.isInvalidated).toBe(true);
  });
});
