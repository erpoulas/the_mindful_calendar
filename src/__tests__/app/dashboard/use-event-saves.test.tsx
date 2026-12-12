import { afterEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { toast } from "sonner";
import { useDeleteEvent, useMoveEvent, useSaveEventForm } from "@/app/dashboard/use-event-saves";
import { api, ApiRequestError } from "@/lib/api-client";
import { calendarEventsQuery, type CalendarStoreEvent } from "@/lib/calendar-store";
import { postItsQuery } from "@/lib/post-its-store";
import { makeQueryClient } from "@/lib/query-client";

const refresh = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));
vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-client")>()),
  api: { get: vi.fn(async () => []), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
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

function setUp<Result>(hook: () => Result = useMoveEvent as () => Result) {
  const queryClient = makeQueryClient();
  queryClient.setQueryData(calendarEventsQuery(WEEK).queryKey, [GYM]);
  const { result } = renderHook(hook, {
    wrapper: ({ children }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>,
  });
  const shown = () => queryClient.getQueryData(calendarEventsQuery(WEEK).queryKey) ?? [];
  const shownStart = () => shown()[0]?.startAt;
  const isOutOfDate = () => queryClient.getQueryState(calendarEventsQuery(WEEK).queryKey)?.isInvalidated;
  return { result, queryClient, shown, shownStart, isOutOfDate };
}

afterEach(() => {
  vi.clearAllMocks();
});

describe("useMoveEvent", () => {
  it("shows the event at its new time at once, while the save is still on its way", async () => {
    vi.mocked(api.patch).mockReturnValue(new Promise(() => {}));
    const { result, shownStart } = setUp(useMoveEvent);

    act(() => result.current.mutate(MOVE));

    await waitFor(() => expect(shownStart()).toEqual(MOVE.startAt));
    expect(api.patch).toHaveBeenCalledWith("/api/events/gym/move", { startAt: MOVE.startAt, endAt: MOVE.endAt });
  });

  it("puts the event back and says so when the save fails", async () => {
    vi.mocked(api.patch).mockRejectedValue(new ApiRequestError(404, "That event wasn't found"));
    const { result, shownStart } = setUp(useMoveEvent);

    act(() => result.current.mutate(MOVE));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Couldn't move “Gym”. It's back where it was."));
    expect(shownStart()).toEqual(GYM.startAt);
  });

  it("reloads the week once the save is done, to match what was saved", async () => {
    vi.mocked(api.patch).mockResolvedValue({});
    const { result, isOutOfDate } = setUp(useMoveEvent);

    act(() => result.current.mutate(MOVE));

    await waitFor(() => expect(isOutOfDate()).toBe(true));
  });

  it("sends quick moves one after another, and reloads only after the last", async () => {
    let finishFirst = () => {};
    vi.mocked(api.patch)
      .mockReturnValueOnce(new Promise((resolve) => (finishFirst = () => resolve({}))))
      .mockReturnValueOnce(new Promise(() => {}));
    const { result, shownStart, isOutOfDate } = setUp(useMoveEvent);
    const later = new Date("2026-12-11T09:00:00Z");

    act(() => result.current.mutate(MOVE));
    act(() => result.current.mutate({ ...MOVE, startAt: later }));

    // Both show at once, but the second waits to be sent.
    await waitFor(() => expect(shownStart()).toEqual(later));
    expect(api.patch).toHaveBeenCalledTimes(1);

    await act(async () => finishFirst());

    await waitFor(() => expect(api.patch).toHaveBeenCalledTimes(2));
    expect(isOutOfDate()).toBe(false);
  });
});

const DETAILS = { mainTimeZone: "UTC", intentions: [] };
const RUN = { title: "Run", startAt: "2026-12-10T07:00:00Z", endAt: "2026-12-10T08:00:00Z" };

describe("useSaveEventForm", () => {
  it("shows a new event at once and saves it with an id made here, so a retry can't add it twice", async () => {
    vi.mocked(api.post).mockReturnValue(new Promise(() => {}));
    const { result, shown } = setUp(() => useSaveEventForm({ kind: "new", postItId: "p1" }, DETAILS));

    act(() => result.current(RUN));

    await waitFor(() => expect(shown().map((e) => e.title)).toEqual(["Gym", "Run"]));
    const newId = shown()[1].id;
    expect(api.post).toHaveBeenCalledWith("/api/events", { ...RUN, id: newId, postItId: "p1" });
  });

  it("takes the post-it it was made from off the board at once, and reloads the post-its once saved", async () => {
    vi.mocked(api.post).mockResolvedValue({});
    const { result, queryClient } = setUp(() => useSaveEventForm({ kind: "new", postItId: "p1" }, DETAILS));
    queryClient.setQueryData(postItsQuery.queryKey, [{ id: "p1", text: "Run", order: 0, createdAt: new Date() }]);

    act(() => result.current(RUN));

    await waitFor(() => expect(queryClient.getQueryData(postItsQuery.queryKey)).toEqual([]));
    await waitFor(() => expect(queryClient.getQueryState(postItsQuery.queryKey)?.isInvalidated).toBe(true));
  });

  it("shows an edit at once, keeping what the form doesn't change", async () => {
    vi.mocked(api.patch).mockReturnValue(new Promise(() => {}));
    const { result, shown } = setUp(() => useSaveEventForm({ kind: "edit", eventId: "gym" }, DETAILS));

    act(() => result.current(RUN));

    await waitFor(() => expect(shown()).toMatchObject([{ id: "gym", title: "Run", journalEntry: null }]));
    expect(api.patch).toHaveBeenCalledWith("/api/events/gym", RUN);
  });

  it("takes a failed new event off the calendar and offers to try again", async () => {
    vi.mocked(api.post).mockRejectedValueOnce(new ApiRequestError(400, "Check the highlighted fields"));
    vi.mocked(api.post).mockReturnValue(new Promise(() => {}));
    const { result, shown } = setUp(() => useSaveEventForm({ kind: "new" }, DETAILS));

    act(() => result.current(RUN));

    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(shown().map((e) => e.title)).toEqual(["Gym"]);
    const [message, options] = vi.mocked(toast.error).mock.calls[0];
    expect(message).toBe("Couldn't add “Run”.");

    act(() => (options?.action as { onClick: () => void } | undefined)?.onClick());

    await waitFor(() => expect(shown().map((e) => e.title)).toEqual(["Gym", "Run"]));
    const [first, second] = vi.mocked(api.post).mock.calls;
    expect(second).toEqual(first);
  });

  it("redraws the page once saved, for the sidebar and any post-it it came from", async () => {
    vi.mocked(api.post).mockResolvedValue({});
    const { result } = setUp(() => useSaveEventForm({ kind: "new" }, DETAILS));

    act(() => result.current(RUN));

    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });
});

describe("useDeleteEvent", () => {
  it("takes the event off at once, and puts it back with a message if the delete fails", async () => {
    let fail: (error: Error) => void = () => {};
    vi.mocked(api.delete).mockReturnValue(new Promise((_resolve, reject) => (fail = reject)));
    const { result, shown } = setUp(useDeleteEvent);

    act(() => result.current.mutate({ eventId: "gym" }));

    await waitFor(() => expect(shown()).toEqual([]));
    expect(api.delete).toHaveBeenCalledWith("/api/events/gym");

    await act(async () => fail(new ApiRequestError(404, "That event wasn't found")));

    await waitFor(() => expect(shown().map((e) => e.title)).toEqual(["Gym"]));
    expect(vi.mocked(toast.error).mock.calls[0][0]).toBe("Couldn't delete “Gym”. It's back on the calendar.");
  });
});
