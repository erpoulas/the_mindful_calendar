import { afterEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAffirmationListSaves, useTodayAffirmationSaves } from "@/app/dashboard/overlays/use-affirmation-saves";
import type { AffirmationsBoard } from "@/lib/affirmations-board";
import { affirmationsQuery } from "@/lib/affirmations-store";
import { api, ApiRequestError } from "@/lib/api-client";
import { makeQueryClient } from "@/lib/query-client";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));
vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-client")>()),
  api: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

const BOARD: AffirmationsBoard = {
  items: [{ id: "a1", text: "I can" }],
  chosen: null,
  timeZone: "UTC",
  userId: "user-1",
};
const never = () => new Promise<never>(() => {});

function setUp<Result>(hook: () => Result) {
  const queryClient = makeQueryClient();
  queryClient.setQueryData(affirmationsQuery.queryKey, BOARD);
  const { result } = renderHook(hook, {
    wrapper: ({ children }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>,
  });
  return { result, board: () => queryClient.getQueryData(affirmationsQuery.queryKey)! };
}

afterEach(() => {
  vi.clearAllMocks();
});

describe("useAffirmationListSaves", () => {
  it("adds one at once, saving it with an id made here", async () => {
    vi.mocked(api.post).mockImplementation(never);
    const { result, board } = setUp(useAffirmationListSaves);

    act(() => result.current.add("I rest"));

    await waitFor(() => expect(board().items.map((item) => item.text)).toEqual(["I can", "I rest"]));
    expect(api.post).toHaveBeenCalledWith("/api/affirmations", { id: board().items[1].id, text: "I rest" });
  });

  it("edits and deletes at once", async () => {
    vi.mocked(api.patch).mockImplementation(never);
    vi.mocked(api.delete).mockImplementation(never);
    const { result, board } = setUp(useAffirmationListSaves);

    act(() => result.current.rename("a1", "I can rest"));
    await waitFor(() => expect(board().items[0].text).toBe("I can rest"));
    act(() => result.current.remove("a1"));

    await waitFor(() => expect(board().items).toEqual([]));
    expect(api.patch).toHaveBeenCalledWith("/api/affirmations/a1", { text: "I can rest" });
  });

  it("puts a deleted one back and says so when the delete fails", async () => {
    vi.mocked(api.delete).mockRejectedValue(new ApiRequestError(404, "That affirmation wasn't found"));
    const { result, board } = setUp(useAffirmationListSaves);

    act(() => result.current.remove("a1"));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Couldn't delete “I can”. It's back on your list."));
    expect(board().items).toEqual(BOARD.items);
  });
});

describe("useTodayAffirmationSaves", () => {
  it("pins one at once, and unpins it, keeping it for the rest of today", async () => {
    vi.mocked(api.put).mockResolvedValue({});
    vi.mocked(api.get).mockImplementation(never);
    const { result, board } = setUp(useTodayAffirmationSaves);

    act(() => result.current.choose("I rest", true));
    await waitFor(() => expect(board().chosen).toEqual({ text: "I rest", keepUntil: null }));
    expect(api.put).toHaveBeenCalledWith("/api/affirmations/today", { text: "I rest", pinned: true });

    act(() => result.current.choose("I rest", false));
    await waitFor(() => expect(board().chosen?.keepUntil).not.toBeNull());
    // Sent once the pin before it is saved.
    await waitFor(() => expect(api.put).toHaveBeenCalledWith("/api/affirmations/today", { text: "I rest", pinned: false }));
  });

  it("says which one couldn't be saved, and puts the old one back", async () => {
    vi.mocked(api.put).mockRejectedValue(new ApiRequestError(400, "Text is required"));
    const { result, board } = setUp(useTodayAffirmationSaves);

    act(() => result.current.choose("I rest", true));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Couldn't save “I rest”.", expect.anything()));
    expect(board().chosen).toBeNull();
  });
});
