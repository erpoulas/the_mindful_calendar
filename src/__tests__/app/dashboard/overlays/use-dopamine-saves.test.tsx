import { afterEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { toast } from "sonner";
import { useDopamineSaves } from "@/app/dashboard/overlays/use-dopamine-saves";
import { api, ApiRequestError } from "@/lib/api-client";
import type { DopamineMenu } from "@/lib/dopamine-menu-board";
import { dopamineMenuQuery } from "@/lib/dopamine-menu-store";
import { makeQueryClient } from "@/lib/query-client";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));
vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-client")>()),
  api: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

const MENU: DopamineMenu = {
  items: [{ id: "a", text: "Take a walk", intentionId: null, course: "APPETIZER" }],
  pickId: "a",
};
const never = () => new Promise<never>(() => {});

function setUp() {
  const queryClient = makeQueryClient();
  queryClient.setQueryData(dopamineMenuQuery.queryKey, MENU);
  const { result } = renderHook(useDopamineSaves, {
    wrapper: ({ children }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>,
  });
  return { result, items: () => queryClient.getQueryData(dopamineMenuQuery.queryKey)!.items };
}

afterEach(() => {
  vi.clearAllMocks();
});

describe("useDopamineSaves", () => {
  it("adds an item at once, saving it with an id made here", async () => {
    vi.mocked(api.post).mockImplementation(never);
    const { result, items } = setUp();

    act(() => result.current.add("Dance", "DESSERT"));

    await waitFor(() => expect(items()).toHaveLength(2));
    expect(items()[1]).toMatchObject({ text: "Dance", course: "DESSERT", intentionId: null });
    expect(api.post).toHaveBeenCalledWith("/api/dopamine-menu", { id: items()[1].id, text: "Dance", course: "DESSERT" });
  });

  it("changes text, intention and course at once, each in its own save", async () => {
    vi.mocked(api.patch).mockResolvedValue({});
    const { result, items } = setUp();

    act(() => {
      result.current.setText("a", "Take a long walk");
      result.current.setIntention("a", "i1");
      result.current.setCourse("a", null);
    });

    await waitFor(() =>
      expect(items()[0]).toEqual({ id: "a", text: "Take a long walk", intentionId: "i1", course: null }),
    );
    await waitFor(() => expect(api.patch).toHaveBeenCalledTimes(3));
    expect(api.patch).toHaveBeenNthCalledWith(1, "/api/dopamine-menu/a", { text: "Take a long walk" });
    expect(api.patch).toHaveBeenNthCalledWith(2, "/api/dopamine-menu/a", { intentionId: "i1" });
    expect(api.patch).toHaveBeenNthCalledWith(3, "/api/dopamine-menu/a", { course: null });
  });

  it("puts a moved item back and says so when the save fails", async () => {
    vi.mocked(api.patch).mockRejectedValue(new ApiRequestError(404, "That item wasn't found"));
    const { result, items } = setUp();

    act(() => result.current.setCourse("a", "SIDE"));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Couldn't change “Take a walk”. It's back as it was."));
    expect(items()).toEqual(MENU.items);
  });

  it("deletes at once, and puts it back when the delete fails", async () => {
    vi.mocked(api.delete).mockRejectedValue(new ApiRequestError(404, "That item wasn't found"));
    const { result, items } = setUp();

    act(() => result.current.remove("a"));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Couldn't delete “Take a walk”. It's back on the menu."));
    expect(items()).toEqual(MENU.items);
  });
});
