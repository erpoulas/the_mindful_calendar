import { afterEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { toast } from "sonner";
import { useIntentionSaves } from "@/app/dashboard/overlays/use-intention-saves";
import { api, ApiRequestError } from "@/lib/api-client";
import { intentionsQuery, type StoredIntention } from "@/lib/intentions-store";
import { makeQueryClient } from "@/lib/query-client";

const { refresh } = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));
vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-client")>()),
  api: { get: vi.fn(() => new Promise(() => {})), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

const INTENTIONS: StoredIntention[] = [
  { id: "i1", name: "Health", color: "sage", isSystem: false, createdAt: new Date("2026-11-01T00:00:00Z") },
];
const never = () => new Promise<never>(() => {});

function setUp() {
  const queryClient = makeQueryClient();
  queryClient.setQueryData(intentionsQuery.queryKey, INTENTIONS);
  const { result } = renderHook(useIntentionSaves, {
    wrapper: ({ children }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>,
  });
  return { result, intentions: () => queryClient.getQueryData(intentionsQuery.queryKey)! };
}

afterEach(() => {
  vi.clearAllMocks();
});

describe("useIntentionSaves", () => {
  it("adds one at once, sending no color when it has none", async () => {
    vi.mocked(api.post).mockImplementation(never);
    const { result, intentions } = setUp();

    act(() => result.current.add({ name: "Family", color: null }));

    await waitFor(() => expect(intentions()).toHaveLength(2));
    expect(api.post).toHaveBeenCalledWith("/api/intentions", { id: intentions()[1].id, name: "Family" });
  });

  it("edits and recolors at once", async () => {
    vi.mocked(api.patch).mockImplementation(never);
    const { result, intentions } = setUp();

    act(() => result.current.edit("i1", { name: "Body", color: "grape" }));
    await waitFor(() => expect(intentions()[0]).toMatchObject({ name: "Body", color: "grape" }));
    act(() => result.current.recolor("i1", null));

    await waitFor(() => expect(intentions()[0].color).toBeNull());
    expect(api.patch).toHaveBeenCalledWith("/api/intentions/i1", { name: "Body", color: "grape" });
  });

  it("deletes at once and redraws the page once it's saved", async () => {
    vi.mocked(api.delete).mockResolvedValue({});
    const { result, intentions } = setUp();

    act(() => result.current.remove("i1"));

    await waitFor(() => expect(intentions()).toEqual([]));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it("puts the color back and says so when the save fails", async () => {
    vi.mocked(api.patch).mockRejectedValue(new ApiRequestError(404, "That intention wasn't found"));
    const { result, intentions } = setUp();

    act(() => result.current.recolor("i1", "grape"));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Couldn't change “Health”'s color. It's back as it was."));
    expect(intentions()[0].color).toBe("sage");
  });
});
