import { afterEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { toast } from "sonner";
import { useJournalSaves } from "@/app/dashboard/overlays/use-journal-saves";
import { api, ApiRequestError } from "@/lib/api-client";
import type { JournalDetail } from "@/lib/journal-detail";
import { journalDetailQuery, journalsQuery, type StoredJournal } from "@/lib/journals-store";
import { makeQueryClient } from "@/lib/query-client";

const { refresh } = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));
vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-client")>()),
  api: { get: vi.fn(() => new Promise(() => {})), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

const at = new Date("2026-12-01T20:00:00Z");
const JOURNALS: StoredJournal[] = [{ id: "j1", name: "Gratitude", createdAt: at, lastOpenedAt: at }];
const GRATITUDE: JournalDetail = {
  id: "j1",
  name: "Gratitude",
  prompts: [],
  entries: [{ id: "e1", content: "Hi", promptText: "Old prompt", createdAt: at }],
  schedule: null,
};
const never = () => new Promise<never>(() => {});

function setUp() {
  const queryClient = makeQueryClient();
  queryClient.setQueryData(journalsQuery.queryKey, JOURNALS);
  queryClient.setQueryData(journalDetailQuery("j1").queryKey, GRATITUDE);
  const { result } = renderHook(useJournalSaves, {
    wrapper: ({ children }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>,
  });
  return {
    saves: () => result.current,
    journals: () => queryClient.getQueryData(journalsQuery.queryKey)!,
    gratitude: () => queryClient.getQueryData(journalDetailQuery("j1").queryKey),
  };
}

afterEach(() => {
  vi.clearAllMocks();
});

describe("useJournalSaves", () => {
  it("starts a journal at once with an id made here, and gives that id back to open it", async () => {
    vi.mocked(api.post).mockImplementation(never);
    const { saves, journals } = setUp();

    let id = "";
    act(() => {
      id = saves().createJournal("Dreams");
    });

    await waitFor(() => expect(journals()[0]).toMatchObject({ id, name: "Dreams" }));
    expect(api.post).toHaveBeenCalledWith("/api/journals", { id, name: "Dreams" });
  });

  it("starts today's page at once and gives back its id once saved", async () => {
    vi.mocked(api.post).mockResolvedValue({});
    const { saves, gratitude } = setUp();

    let saved: Promise<string | null> = Promise.resolve(null);
    act(() => {
      saved = saves().createEntry("j1", "Dear journal");
    });

    const id = await saved;
    expect(gratitude()?.entries[0]).toMatchObject({ id, content: "Dear journal" });
    expect(api.post).toHaveBeenCalledWith("/api/journals/j1/entries", { id, content: "Dear journal" });
  });

  it("gives back no id, with no message, when the page couldn't be started", async () => {
    vi.mocked(api.post).mockRejectedValue(new ApiRequestError(404, "That journal wasn't found"));
    const { saves, gratitude } = setUp();

    let saved: Promise<string | null> = Promise.resolve("");
    act(() => {
      saved = saves().createEntry("j1", "Dear journal");
    });

    expect(await saved).toBeNull();
    expect(gratitude()?.entries).toHaveLength(1);
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("saves a page's writing, clearing an old prompt, and rejects if it couldn't", async () => {
    vi.mocked(api.patch).mockResolvedValueOnce({});
    const { saves, gratitude } = setUp();

    await act(() => saves().updateEntry("e1", { content: "Hello", promptText: "" }));

    expect(gratitude()?.entries[0]).toMatchObject({ content: "Hello", promptText: null });
    expect(api.patch).toHaveBeenCalledWith("/api/journal-entries/e1", { content: "Hello", promptText: "" });

    vi.mocked(api.patch).mockRejectedValueOnce(new ApiRequestError(404, "That page wasn't found"));
    await act(() => expect(saves().updateEntry("e1", { content: "Again" })).rejects.toThrow());
  });

  it("deletes a journal at once, choosing what happens to its past events, and redraws the page", async () => {
    vi.mocked(api.delete).mockResolvedValue({});
    const { saves, journals, gratitude } = setUp();

    act(() => saves().deleteJournal("j1", "delete"));

    await waitFor(() => expect(journals()).toEqual([]));
    expect(gratitude()).toBeUndefined();
    expect(api.delete).toHaveBeenCalledWith("/api/journals/j1", { pastEvents: "delete" });
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it("sets the journal time at once (no days turns it off)", async () => {
    vi.mocked(api.put).mockImplementation(never);
    const { saves, gratitude } = setUp();

    act(() => saves().setSchedule("j1", { weekdays: [2], startMinutes: 600, durationMinutes: 20 }));
    await waitFor(() => expect(gratitude()?.schedule).toEqual({ weekdays: [2], startMinutes: 600, durationMinutes: 20 }));
    act(() => saves().setSchedule("j1", { weekdays: [], startMinutes: 600, durationMinutes: 20 }));

    await waitFor(() => expect(gratitude()?.schedule).toBeNull());
  });
});
