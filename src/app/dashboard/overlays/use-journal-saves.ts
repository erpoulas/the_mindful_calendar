"use client";

import type { QueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import type { JournalDetail } from "@/lib/journal-detail";
import { JournalsStore } from "@/lib/journals-store";
import type { StoredArea } from "@/lib/stored-results";
import { useStoreSave } from "../use-store-save";

/** The journals store, reloading `alsoChanges` too once saved. */
const journalsStore =
  (alsoChanges: StoredArea[] = []) =>
  (queryClient: QueryClient) =>
    new JournalsStore(queryClient, alsoChanges);

type Schedule = NonNullable<JournalDetail["schedule"]>;
type EntryChange = { entryId: string; content?: string; promptText?: string };

/**
 * Every change in the Journals popup: each shows at once and saves in the
 * background. A page's own saves return promises instead of showing a
 * message, since the page shows "Saving..." and "Couldn't save" itself.
 * Deleting a journal or changing its journal time redraws the page, whose
 * calendar draws the journal times.
 */
export function useJournalSaves() {
  const nameOf = (store: JournalsStore, journalId: string) => store.journal(journalId)?.name ?? "the journal";

  const createJournal = useStoreSave({
    store: journalsStore(),
    send: (journal: { id: string; name: string }) => api.post("/api/journals", journal),
    show: (store, journal) => {
      store.addJournal(journal);
      return journal.name;
    },
    failed: (name) => `Couldn't start “${name}”.`,
    offerRetry: true,
  });
  const renameJournal = useStoreSave({
    store: journalsStore(["events"]),
    send: ({ journalId, name }: { journalId: string; name: string }) => api.patch(`/api/journals/${journalId}`, { name }),
    show: (store, { journalId, name }) => {
      store.renameJournal(journalId, name);
      return name;
    },
    failed: (name) => `Couldn't rename the journal to “${name}”. It's back as it was.`,
    offerRetry: true,
  });
  const markOpened = useStoreSave({
    store: journalsStore(),
    send: (journalId: string) => api.post(`/api/journals/${journalId}/opened`),
    show: (store, journalId) => {
      store.markOpened(journalId, new Date());
      return nameOf(store, journalId);
    },
    failed: () => null,
  });
  const deleteJournal = useStoreSave({
    store: journalsStore(["events"]),
    send: ({ journalId, pastEvents }: { journalId: string; pastEvents: "delete" | "keep" }) =>
      api.delete(`/api/journals/${journalId}`, { pastEvents }),
    show: (store, { journalId }) => {
      const name = nameOf(store, journalId);
      store.removeJournal(journalId);
      return name;
    },
    failed: (name) => `Couldn't delete “${name}”. It's back.`,
    redrawPage: true,
  });
  const addPrompt = useStoreSave({
    store: journalsStore(),
    send: ({ journalId, id, text }: { journalId: string; id: string; text: string }) =>
      api.post(`/api/journals/${journalId}/prompts`, { id, text }),
    show: (store, { journalId, id, text }) => {
      store.addPrompt(journalId, { id, text });
      return text;
    },
    failed: (text) => `Couldn't save the prompt “${text}”.`,
    offerRetry: true,
  });
  const deletePrompt = useStoreSave({
    store: journalsStore(),
    send: (promptId: string) => api.delete(`/api/journal-prompts/${promptId}`),
    show: (store, promptId) => {
      store.removePrompt(promptId);
      return "";
    },
    failed: () => "Couldn't delete the prompt. It's back.",
  });
  const createEntry = useStoreSave({
    // A page adds an event, tagged with the Journal intention.
    store: journalsStore(["events", "intentions"]),
    send: ({ journalId, id, content }: { journalId: string; id: string; content: string }) =>
      api.post(`/api/journals/${journalId}/entries`, { id, content }),
    show: (store, { journalId, id, content }) => {
      store.addEntry(journalId, { id, content, promptText: null, createdAt: new Date() });
      return "";
    },
    failed: () => null,
  });
  const updateEntry = useStoreSave({
    store: journalsStore(),
    send: ({ entryId, ...change }: EntryChange) => api.patch(`/api/journal-entries/${entryId}`, change),
    show: (store, { entryId, content, promptText }) => {
      store.changeEntry(entryId, {
        ...(content !== undefined && { content }),
        ...(promptText !== undefined && { promptText: promptText || null }),
      });
      return "";
    },
    failed: () => null,
  });
  const deleteEntry = useStoreSave({
    store: journalsStore(["events"]),
    send: (entryId: string) => api.delete(`/api/journal-entries/${entryId}`),
    show: (store, entryId) => {
      store.removeEntry(entryId);
      return "";
    },
    failed: () => "Couldn't delete the page.",
  });
  const setSchedule = useStoreSave({
    store: journalsStore(),
    send: ({ journalId, schedule }: { journalId: string; schedule: Schedule }) =>
      api.put(`/api/journals/${journalId}/schedule`, schedule),
    show: (store, { journalId, schedule }) => {
      store.setSchedule(journalId, schedule.weekdays.length > 0 ? schedule : null);
      return nameOf(store, journalId);
    },
    failed: (name) => `Couldn't save the journal time for “${name}”.`,
    redrawPage: true,
  });

  return {
    /** Returns the new journal's id, to open it. Made here, so a retried save can't make two. */
    createJournal: (name: string) => {
      const id = crypto.randomUUID();
      createJournal.mutate({ id, name });
      return id;
    },
    renameJournal: (journalId: string, name: string) => renameJournal.mutate({ journalId, name }),
    markOpened: (journalId: string) => markOpened.mutate(journalId),
    deleteJournal: (journalId: string, pastEvents: "delete" | "keep") => deleteJournal.mutate({ journalId, pastEvents }),
    addPrompt: (journalId: string, text: string) => addPrompt.mutate({ journalId, id: crypto.randomUUID(), text }),
    deletePrompt: (promptId: string) => deletePrompt.mutate(promptId),
    /** Starts today's page; resolves to its id once saved, or null if it couldn't be. */
    createEntry: async (journalId: string, content: string) => {
      const id = crypto.randomUUID();
      try {
        await createEntry.mutateAsync({ journalId, id, content });
        return id;
      } catch {
        return null;
      }
    },
    /** Resolves once saved; rejects if it couldn't be. */
    updateEntry: (entryId: string, change: Omit<EntryChange, "entryId">) =>
      updateEntry.mutateAsync({ entryId, ...change }).then(() => undefined),
    deleteEntry: (entryId: string) => deleteEntry.mutateAsync(entryId).then(() => undefined),
    setSchedule: (journalId: string, schedule: Schedule) => setSchedule.mutate({ journalId, schedule }),
  };
}
