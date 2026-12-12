import { queryOptions, type QueryClient } from "@tanstack/react-query";
import { api } from "./api-client";
import type { JournalDetail, JournalDetailEntry } from "./journal-detail";
import type { listJournals } from "./journals";
import { recentFirst } from "./recent-tabs";
import { StoreArea } from "./store-area";
import type { StoredArea } from "./stored-results";

export type StoredJournal = Omit<Awaited<ReturnType<typeof listJournals>>[number], "userId">;

/** Every journal (no pages), most recently opened first. The dashboard fills it in. */
export const journalsQuery = queryOptions({
  queryKey: ["journals"],
  queryFn: () => api.get<StoredJournal[]>("/api/journals"),
});

/** One journal's pages, prompts and journal time, loaded when it's opened. */
export const journalDetailQuery = (journalId: string) =>
  queryOptions({
    queryKey: ["journals", journalId],
    queryFn: () => api.get<JournalDetail>(`/api/journals/${journalId}`),
  });

/** The journals in the browser's store; each save shows its change here at once. */
export class JournalsStore extends StoreArea {
  constructor(
    queryClient: QueryClient,
    /** Other areas a save changes too, reloaded with the journals (a page's event: "events"). */
    private readonly alsoChanges: StoredArea[] = [],
  ) {
    super(queryClient, "journals");
  }

  journal(journalId: string) {
    return this.journals().find((journal) => journal.id === journalId);
  }

  detail(journalId: string) {
    return this.queryClient.getQueryData(journalDetailQuery(journalId).queryKey);
  }

  /** A page, with the journal it's in (among the journals loaded so far). */
  findEntry(entryId: string) {
    // The area also holds the list of journals, which has no pages.
    for (const [, detail] of this.queryClient.getQueriesData<JournalDetail>({ queryKey: [this.area] })) {
      const entry = detail && !Array.isArray(detail) ? detail.entries.find((one) => one.id === entryId) : undefined;
      if (detail && entry) return { journal: detail, entry };
    }
    return undefined;
  }

  addJournal({ id, name }: { id: string; name: string }) {
    const now = new Date();
    this.changeJournals((journals) => [...journals, { id, name, createdAt: now, lastOpenedAt: now }]);
    this.queryClient.setQueryData(journalDetailQuery(id).queryKey, { id, name, prompts: [], entries: [], schedule: null });
  }

  renameJournal(journalId: string, name: string) {
    this.changeJournals((journals) => journals.map((journal) => (journal.id === journalId ? { ...journal, name } : journal)));
    this.changeDetail(journalId, (detail) => ({ ...detail, name }));
  }

  markOpened(journalId: string, at: Date) {
    this.changeJournals((journals) =>
      journals.map((journal) => (journal.id === journalId ? { ...journal, lastOpenedAt: at } : journal)),
    );
  }

  removeJournal(journalId: string) {
    this.changeJournals((journals) => journals.filter((journal) => journal.id !== journalId));
    this.queryClient.removeQueries({ queryKey: journalDetailQuery(journalId).queryKey, exact: true });
  }

  addPrompt(journalId: string, prompt: { id: string; text: string }) {
    this.changeDetail(journalId, (detail) => ({ ...detail, prompts: [...detail.prompts, prompt] }));
  }

  removePrompt(promptId: string) {
    this.changeEveryDetail((detail) => ({ ...detail, prompts: detail.prompts.filter((prompt) => prompt.id !== promptId) }));
  }

  /** A new page goes first: pages are newest first. */
  addEntry(journalId: string, entry: JournalDetailEntry) {
    this.changeDetail(journalId, (detail) => ({ ...detail, entries: [entry, ...detail.entries] }));
  }

  changeEntry(entryId: string, change: Partial<Pick<JournalDetailEntry, "content" | "promptText">>) {
    this.changeEveryDetail((detail) => ({
      ...detail,
      entries: detail.entries.map((entry) => (entry.id === entryId ? { ...entry, ...change } : entry)),
    }));
  }

  removeEntry(entryId: string) {
    this.changeEveryDetail((detail) => ({ ...detail, entries: detail.entries.filter((entry) => entry.id !== entryId) }));
  }

  setSchedule(journalId: string, schedule: JournalDetail["schedule"]) {
    this.changeDetail(journalId, (detail) => ({ ...detail, schedule }));
  }

  override async refresh() {
    await Promise.all(
      [this.area, ...this.alsoChanges].map((area) => this.queryClient.invalidateQueries({ queryKey: [area] })),
    );
  }

  private journals() {
    return this.queryClient.getQueryData(journalsQuery.queryKey) ?? [];
  }

  private changeJournals(update: (journals: StoredJournal[]) => StoredJournal[]) {
    this.queryClient.setQueryData(journalsQuery.queryKey, (journals) => journals && recentFirst(update(journals)));
  }

  private changeDetail(journalId: string, update: (detail: JournalDetail) => JournalDetail) {
    this.queryClient.setQueryData(journalDetailQuery(journalId).queryKey, (detail) => detail && update(detail));
  }

  /** For a change found by a prompt's or page's id: whichever loaded journal holds it. */
  private changeEveryDetail(update: (detail: JournalDetail) => JournalDetail) {
    for (const journal of this.journals()) this.changeDetail(journal.id, update);
  }
}
