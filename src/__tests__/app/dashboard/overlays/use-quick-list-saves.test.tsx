import { afterEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { toast } from "sonner";
import { useQuickListSaves } from "@/app/dashboard/overlays/use-quick-list-saves";
import { api, ApiRequestError } from "@/lib/api-client";
import { postItsQuery } from "@/lib/post-its-store";
import { makeQueryClient } from "@/lib/query-client";
import { quickListsQuery, type StoredQuickList } from "@/lib/quick-lists-store";

const refresh = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));
vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-client")>()),
  api: { get: vi.fn(() => new Promise(() => {})), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

const at = new Date("2026-12-01T00:00:00Z");
const GROCERIES: StoredQuickList = {
  id: "l1",
  name: "Groceries",
  isPostIts: false,
  createdAt: at,
  lastOpenedAt: at,
  items: [{ id: "i1", text: "Milk", done: false }],
};
const POST_ITS: StoredQuickList = { ...GROCERIES, id: "l2", name: "Post-its", isPostIts: true, items: [{ id: "p1", text: "Call mom", done: false }] };
const never = () => new Promise<never>(() => {});

function setUp() {
  const queryClient = makeQueryClient();
  queryClient.setQueryData(quickListsQuery.queryKey, [GROCERIES, POST_ITS]);
  queryClient.setQueryData(postItsQuery.queryKey, []);
  const { result } = renderHook(useQuickListSaves, {
    wrapper: ({ children }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>,
  });
  const list = (id: string) => queryClient.getQueryData(quickListsQuery.queryKey)!.find((one) => one.id === id);
  const postItsOutOfDate = () => queryClient.getQueryState(postItsQuery.queryKey)?.isInvalidated;
  return { saves: () => result.current, list, postItsOutOfDate };
}

afterEach(() => {
  vi.clearAllMocks();
});

describe("useQuickListSaves", () => {
  it("makes a list at once with an id made here, and gives that id back to open it", async () => {
    vi.mocked(api.post).mockImplementation(never);
    const { saves, list } = setUp();

    let id = "";
    act(() => {
      id = saves().createList("Packing");
    });

    await waitFor(() => expect(list(id)).toMatchObject({ name: "Packing", isPostIts: false, items: [] }));
    expect(api.post).toHaveBeenCalledWith("/api/quick-lists", { id, name: "Packing" });
  });

  it("adds, rewords and ticks items at once", async () => {
    vi.mocked(api.post).mockResolvedValue({});
    vi.mocked(api.patch).mockResolvedValue({});
    const { saves, list } = setUp();

    act(() => saves().addItem("l1", "Eggs"));
    act(() => saves().setText("i1", "Oat milk"));
    act(() => saves().setDone("i1", true));

    await waitFor(() => expect(list("l1")?.items.map(({ text, done }) => [text, done])).toEqual([["Oat milk", true], ["Eggs", false]]));
    await waitFor(() => expect(api.patch).toHaveBeenCalledWith("/api/quick-list-items/i1", { done: true }));
    expect(api.post).toHaveBeenCalledWith("/api/quick-lists/l1/items", { id: list("l1")?.items[1].id, text: "Eggs" });
    expect(refresh).not.toHaveBeenCalled();
  });

  it("reloads the post-its after a change to the Post-its list, without redrawing the page", async () => {
    vi.mocked(api.delete).mockResolvedValue({});
    const { saves, list, postItsOutOfDate } = setUp();

    act(() => saves().deleteItem("p1"));

    await waitFor(() => expect(list("l2")?.items).toEqual([]));
    await waitFor(() => expect(postItsOutOfDate()).toBe(true));
    expect(refresh).not.toHaveBeenCalled();
  });

  it("takes an item off its list at once when it moves to the post-its", async () => {
    vi.mocked(api.post).mockImplementation(never);
    const { saves, list } = setUp();

    act(() => saves().moveToPostIts("i1"));

    await waitFor(() => expect(list("l1")?.items).toEqual([]));
    expect(api.post).toHaveBeenCalledWith("/api/quick-list-items/i1/post-it");
  });

  it("puts a deleted list back and says so when the delete fails", async () => {
    vi.mocked(api.delete).mockRejectedValue(new ApiRequestError(404, "That list wasn't found"));
    const { saves, list } = setUp();

    act(() => saves().deleteList("l1"));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Couldn't delete “Groceries”. It's back."));
    expect(list("l1")).toEqual(GROCERIES);
  });

  it("remembers a list was opened without a word if that fails", async () => {
    vi.mocked(api.post).mockRejectedValue(new ApiRequestError(404, "That list wasn't found"));
    const { saves } = setUp();

    act(() => saves().markOpened("l1"));

    await waitFor(() => expect(api.post).toHaveBeenCalledWith("/api/quick-lists/l1/opened"));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(toast.error).not.toHaveBeenCalled();
  });
});
