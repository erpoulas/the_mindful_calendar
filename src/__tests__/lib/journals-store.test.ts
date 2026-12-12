import { describe, expect, it, vi } from "vitest";
import { api } from "@/lib/api-client";
import type { JournalDetail } from "@/lib/journal-detail";
import { journalDetailQuery, journalsQuery, JournalsStore, type StoredJournal } from "@/lib/journals-store";
import { makeQueryClient } from "@/lib/query-client";

vi.mock("@/lib/api-client", () => ({ api: { get: vi.fn(async () => ({})) } }));

const at = (day: number) => new Date(`2026-12-0${day}T20:00:00Z`);
const JOURNALS: StoredJournal[] = [
  { id: "j1", name: "Gratitude", createdAt: at(1), lastOpenedAt: at(3) },
  { id: "j2", name: "Dreams", createdAt: at(2), lastOpenedAt: at(2) },
];
const GRATITUDE: JournalDetail = {
  id: "j1",
  name: "Gratitude",
  prompts: [{ id: "p1", text: "Why?" }],
  entries: [{ id: "e1", content: "Hi", promptText: null, createdAt: at(3) }],
  schedule: null,
};

function setUp() {
  const queryClient = makeQueryClient();
  queryClient.setQueryData(journalsQuery.queryKey, JOURNALS);
  queryClient.setQueryData(journalDetailQuery("j1").queryKey, GRATITUDE);
  return {
    queryClient,
    store: new JournalsStore(queryClient),
    journals: () => queryClient.getQueryData(journalsQuery.queryKey)!,
    gratitude: () => queryClient.getQueryData(journalDetailQuery("j1").queryKey)!,
  };
}

describe("journal queries", () => {
  it("load the list and one journal from their endpoints, in the journals area", async () => {
    const queryClient = makeQueryClient();
    await queryClient.fetchQuery(journalsQuery);
    await queryClient.fetchQuery(journalDetailQuery("j1"));

    expect(api.get).toHaveBeenCalledWith("/api/journals");
    expect(api.get).toHaveBeenCalledWith("/api/journals/j1");
    expect(journalDetailQuery("j1").queryKey).toEqual(["journals", "j1"]);
  });
});

describe("JournalsStore", () => {
  it("adds a journal first, with an empty detail ready to open", () => {
    const { store, journals, queryClient } = setUp();

    store.addJournal({ id: "j3", name: "Work" });

    expect(journals()[0]).toMatchObject({ id: "j3", name: "Work" });
    expect(queryClient.getQueryData(journalDetailQuery("j3").queryKey)).toEqual({ id: "j3", name: "Work", prompts: [], entries: [], schedule: null });
  });

  it("renames a journal in the list and its detail, and moves an opened one first", () => {
    const { store, journals, gratitude } = setUp();

    store.renameJournal("j1", "Thanks");
    store.markOpened("j2", at(4));

    expect(journals().map((journal) => journal.name)).toEqual(["Dreams", "Thanks"]);
    expect(gratitude().name).toBe("Thanks");
  });

  it("removes a journal with its detail", () => {
    const { store, journals, queryClient } = setUp();

    store.removeJournal("j1");

    expect(journals().map((journal) => journal.id)).toEqual(["j2"]);
    expect(queryClient.getQueryData(journalDetailQuery("j1").queryKey)).toBeUndefined();
  });

  it("adds and removes prompts", () => {
    const { store, gratitude } = setUp();

    store.addPrompt("j1", { id: "p2", text: "What went well?" });
    store.removePrompt("p1");

    expect(gratitude().prompts).toEqual([{ id: "p2", text: "What went well?" }]);
  });

  it("adds a page first, changes and removes pages, and finds one by its id", () => {
    const { store, gratitude } = setUp();
    const today = { id: "e2", content: "Dear journal", promptText: null, createdAt: at(4) };

    store.addEntry("j1", today);
    store.changeEntry("e2", { content: "Dear diary" });
    store.removeEntry("e1");

    expect(gratitude().entries).toEqual([{ ...today, content: "Dear diary" }]);
    expect(store.findEntry("e2")?.journal.id).toBe("j1");
    expect(store.findEntry("e1")).toBeUndefined();
  });

  it("sets the journal time", () => {
    const { store, gratitude } = setUp();

    store.setSchedule("j1", { weekdays: [1], startMinutes: 1260, durationMinutes: 15 });

    expect(gratitude().schedule).toEqual({ weekdays: [1], startMinutes: 1260, durationMinutes: 15 });
  });

  it("reloads the other areas a save changes along with the journals", async () => {
    const { queryClient } = setUp();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");

    await new JournalsStore(queryClient, ["events"]).refresh();

    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["journals"] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["events"] });
  });
});
