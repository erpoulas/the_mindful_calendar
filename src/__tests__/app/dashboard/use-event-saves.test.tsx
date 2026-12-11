import { afterEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { toast } from "sonner";
import { useMoveEvent } from "@/app/dashboard/use-event-saves";
import { api, ApiRequestError } from "@/lib/api-client";
import { calendarEventsQuery, type CalendarStoreEvent } from "@/lib/calendar-store";
import { makeQueryClient } from "@/lib/query-client";

vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));
vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-client")>()),
  api: { get: vi.fn(async () => []), patch: vi.fn() },
}));

const WEEK = { start: new Date("2026-12-07T00:00:00Z"), end: new Date("2026-12-14T00:00:00Z") };
const GYM = {
  id: "gym",
  title: "Gym",
  startAt: new Date("2026-12-09T07:00:00Z"),
  endAt: new Date("2026-12-09T08:00:00Z"),
  intentions: [],
  journalEntry: null,
} as unknown as CalendarStoreEvent;
const MOVE = { eventId: "gym", startAt: new Date("2026-12-10T09:00:00Z"), endAt: new Date("2026-12-10T10:00:00Z") };

function setUp() {
  const queryClient = makeQueryClient();
  queryClient.setQueryData(calendarEventsQuery(WEEK).queryKey, [GYM]);
  const { result } = renderHook(() => useMoveEvent(), {
    wrapper: ({ children }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>,
  });
  const shownStart = () => queryClient.getQueryData(calendarEventsQuery(WEEK).queryKey)?.[0]?.startAt;
  const isOutOfDate = () => queryClient.getQueryState(calendarEventsQuery(WEEK).queryKey)?.isInvalidated;
  return { result, shownStart, isOutOfDate };
}

afterEach(() => {
  vi.clearAllMocks();
});

describe("useMoveEvent", () => {
  it("shows the event at its new time at once, while the save is still on its way", async () => {
    vi.mocked(api.patch).mockReturnValue(new Promise(() => {}));
    const { result, shownStart } = setUp();

    act(() => result.current.mutate(MOVE));

    await waitFor(() => expect(shownStart()).toEqual(MOVE.startAt));
    expect(api.patch).toHaveBeenCalledWith("/api/events/gym/move", { startAt: MOVE.startAt, endAt: MOVE.endAt });
  });

  it("puts the event back and says so when the save fails", async () => {
    vi.mocked(api.patch).mockRejectedValue(new ApiRequestError(404, "That event wasn't found"));
    const { result, shownStart } = setUp();

    act(() => result.current.mutate(MOVE));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Couldn't move “Gym”. It's back where it was."));
    expect(shownStart()).toEqual(GYM.startAt);
  });

  it("reloads the week once the save is done, to match what was saved", async () => {
    vi.mocked(api.patch).mockResolvedValue({});
    const { result, isOutOfDate } = setUp();

    act(() => result.current.mutate(MOVE));

    await waitFor(() => expect(isOutOfDate()).toBe(true));
  });

  it("waits for the last of several quick moves before reloading", async () => {
    let finishFirst = () => {};
    vi.mocked(api.patch)
      .mockReturnValueOnce(new Promise((resolve) => (finishFirst = () => resolve({}))))
      .mockReturnValueOnce(new Promise(() => {}));
    const { result, isOutOfDate } = setUp();

    act(() => result.current.mutate(MOVE));
    act(() => result.current.mutate({ ...MOVE, startAt: new Date("2026-12-11T09:00:00Z") }));
    await waitFor(() => expect(api.patch).toHaveBeenCalledTimes(2));
    await act(async () => finishFirst());

    expect(isOutOfDate()).toBe(false);
  });
});
