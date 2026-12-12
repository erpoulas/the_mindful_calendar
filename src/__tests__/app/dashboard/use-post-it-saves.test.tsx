import { afterEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { toast } from "sonner";
import { usePostItSaves } from "@/app/dashboard/use-post-it-saves";
import { api, ApiRequestError } from "@/lib/api-client";
import { postItsQuery, type StoredPostIt } from "@/lib/post-its-store";
import { makeQueryClient } from "@/lib/query-client";

const { refresh } = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));
vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-client")>()),
  api: { get: vi.fn(() => new Promise(() => {})), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

const POST_ITS: StoredPostIt[] = [
  { id: "p1", text: "Buy stamps", order: 0, createdAt: new Date("2026-12-01T00:00:00Z") },
  { id: "p2", text: "Call mum", order: 1, createdAt: new Date("2026-12-02T00:00:00Z") },
];
const never = () => new Promise<never>(() => {});

function setUp() {
  const queryClient = makeQueryClient();
  queryClient.setQueryData(postItsQuery.queryKey, POST_ITS);
  const { result } = renderHook(usePostItSaves, {
    wrapper: ({ children }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>,
  });
  return { result, postIts: () => queryClient.getQueryData(postItsQuery.queryKey)! };
}

afterEach(() => {
  vi.clearAllMocks();
});

describe("usePostItSaves", () => {
  it("adds one at once, with an id made here", async () => {
    vi.mocked(api.post).mockImplementation(never);
    const { result, postIts } = setUp();

    act(() => result.current.add("Water plants"));

    await waitFor(() => expect(postIts()).toHaveLength(3));
    expect(api.post).toHaveBeenCalledWith("/api/post-its", { id: postIts()[2].id, text: "Water plants" });
  });

  it("rewords and removes at once", async () => {
    vi.mocked(api.patch).mockImplementation(never);
    vi.mocked(api.delete).mockImplementation(never);
    const { result, postIts } = setUp();

    act(() => result.current.setText("p1", "Buy more stamps"));
    await waitFor(() => expect(postIts()[0].text).toBe("Buy more stamps"));
    act(() => result.current.remove("p2"));

    await waitFor(() => expect(postIts()).toHaveLength(1));
    expect(api.patch).toHaveBeenCalledWith("/api/post-its/p1", { text: "Buy more stamps" });
  });

  it("reorders at once, without redrawing the page", async () => {
    vi.mocked(api.put).mockResolvedValue(null);
    const { result, postIts } = setUp();

    act(() => result.current.reorder(["p2", "p1"]));

    await waitFor(() => expect(postIts().map((postIt) => postIt.id)).toEqual(["p2", "p1"]));
    expect(api.put).toHaveBeenCalledWith("/api/post-its/order", { orderedIds: ["p2", "p1"] });
    await act(async () => {});
    expect(refresh).not.toHaveBeenCalled();
  });

  it("brings a post-it back and says so when deleting it fails", async () => {
    vi.mocked(api.delete).mockRejectedValue(new ApiRequestError(404, "That post-it wasn't found"));
    const { result, postIts } = setUp();

    act(() => result.current.remove("p1"));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Couldn't remove “Buy stamps”. It's back."));
    expect(postIts()).toEqual(POST_ITS);
  });
});
