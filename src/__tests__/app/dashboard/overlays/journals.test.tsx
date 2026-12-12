import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { JournalsView } from "@/app/dashboard/overlays/journals";
import { api, ApiRequestError } from "@/lib/api-client";
import type { JournalDetail } from "@/lib/journal-detail";
import { journalDetailQuery, journalsQuery, type StoredJournal } from "@/lib/journals-store";
import { makeQueryClient } from "@/lib/query-client";
import { settingsQuery } from "@/lib/settings-store";

const { address } = vi.hoisted(() => ({ address: { search: "" } }));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(address.search),
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-client")>()),
  api: { get: vi.fn(() => new Promise(() => {})), post: vi.fn(() => new Promise(() => {})), put: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

const longAgo = new Date("2026-11-01T20:00:00Z");
const JOURNALS: StoredJournal[] = [
  { id: "j1", name: "Gratitude", createdAt: longAgo, lastOpenedAt: new Date("2026-11-03T00:00:00Z") },
  { id: "j2", name: "Dreams", createdAt: longAgo, lastOpenedAt: longAgo },
];
const GRATITUDE: JournalDetail = {
  id: "j1",
  name: "Gratitude",
  prompts: [],
  entries: [{ id: "e1", content: "Sunny walk", promptText: null, createdAt: longAgo }],
  schedule: null,
};

function renderFromStore({ detail = true, list = true } = {}) {
  const queryClient = makeQueryClient();
  if (list) queryClient.setQueryData(journalsQuery.queryKey, JOURNALS);
  queryClient.setQueryData(settingsQuery.queryKey, { timezone: "UTC", extraTimezones: [], use24HourClock: false });
  if (detail) queryClient.setQueryData(journalDetailQuery("j1").queryKey, GRATITUDE);
  render(
    <QueryClientProvider client={queryClient}>
      <JournalsView />
    </QueryClientProvider>,
  );
  return { queryClient, journals: () => queryClient.getQueryData(journalsQuery.queryKey)! };
}

afterEach(() => {
  vi.clearAllMocks();
  address.search = "";
});

describe("JournalsView", () => {
  it("opens the most recent journal from the store, on today's page", () => {
    renderFromStore();

    expect(screen.getByRole("link", { name: "Dreams" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /^Today/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Past pages/ })).toHaveTextContent("1");
  });

  it("loads a journal's pages the first time it's opened", async () => {
    address.search = "id=j2";
    renderFromStore();

    expect(screen.getByRole("status")).toHaveTextContent("Loading");
    await waitFor(() => expect(api.get).toHaveBeenCalledWith("/api/journals/j2"));
  });

  it("says so, with a way to try again, when a journal's pages couldn't load", async () => {
    vi.mocked(api.get).mockRejectedValue(new ApiRequestError(404, "That journal wasn't found"));
    renderFromStore({ detail: false });

    expect(await screen.findByText("Couldn't load this journal.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("says so, with a way to try again, when the list of journals couldn't load", async () => {
    vi.mocked(api.get).mockRejectedValue(new ApiRequestError(404, "Not found"));
    renderFromStore({ list: false });

    expect(await screen.findByText("Couldn't load your journals.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("starts today's page from the first thing written on it", async () => {
    renderFromStore();

    const writing = screen.getByRole("textbox", { name: "Writing" });
    fireEvent.change(writing, { target: { value: "Dear journal" } });
    fireEvent.blur(writing);

    await waitFor(() => expect(api.post).toHaveBeenCalledWith("/api/journals/j1/entries", expect.objectContaining({ content: "Dear journal" })));
  });

  it("lists every journal on the More page", () => {
    address.search = "view=all";
    renderFromStore();

    expect(screen.getByRole("list", { name: "All journals" })).toHaveTextContent("GratitudeDreams");
  });

  it("lists a journal's earlier pages on its Past pages screen", () => {
    address.search = "view=past&id=j1";
    renderFromStore();

    expect(screen.getByRole("heading", { name: "Gratitude" })).toBeInTheDocument();
    expect(screen.getByText("Sunny walk")).toBeInTheDocument();
  });

  it("says a journal that's gone isn't here any more", () => {
    address.search = "id=gone";
    renderFromStore();

    expect(screen.getByText("This journal isn't here any more.")).toBeInTheDocument();
  });
});
