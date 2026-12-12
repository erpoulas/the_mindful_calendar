import { z } from "zod";
import { apiRoute, orNotFound } from "@/lib/api-route";
import { db } from "@/lib/db";
import { toJournalDetail } from "@/lib/journal-detail";
import { CreateJournalSchema, DeleteJournalSchema } from "@/lib/journal-schemas";
import { deleteJournal, updateJournal } from "@/lib/journals";
import { storedJournalDetail } from "@/lib/stored-reads";

const JournalIdSchema = z.object({ journalId: z.string().min(1) });

/** One journal's pages, prompts and journal time. */
export const GET = apiRoute({
  input: JournalIdSchema,
  handle: async ({ userId, input: { journalId } }) =>
    toJournalDetail(orNotFound(await storedJournalDetail(userId, journalId), "That journal")),
});

/** Renames it; its pages' events are renamed with it. */
export const PATCH = apiRoute({
  input: CreateJournalSchema.and(JournalIdSchema),
  forgets: ["journals", "events"],
  handle: async ({ userId, input: { journalId, name } }) =>
    orNotFound(await updateJournal(db, { userId, journalId, name }), "That journal"),
});

/** Deletes it with its pages; its journal time and future events leave the calendar. */
export const DELETE = apiRoute({
  input: DeleteJournalSchema.and(JournalIdSchema),
  forgets: ["journals", "events"],
  handle: async ({ userId, input: { journalId, pastEvents } }) =>
    orNotFound(await deleteJournal(db, { userId, journalId, deletePastEvents: pastEvents === "delete" }), "That journal"),
});
