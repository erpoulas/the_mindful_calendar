import { z } from "zod";
import { apiRoute, orNotFound } from "@/lib/api-route";
import { db } from "@/lib/db";
import { UpdateJournalEntrySchema } from "@/lib/journal-schemas";
import { deleteJournalEntry, updateJournalEntry } from "@/lib/journals";

const EntryIdSchema = z.object({ entryId: z.string().min(1) });

/** Saves a page's writing. An emptied old-style prompt ("") is removed. */
export const PATCH = apiRoute({
  input: UpdateJournalEntrySchema.and(EntryIdSchema),
  forgets: ["journals"],
  handle: async ({ userId, input: { entryId, content, promptText } }) =>
    orNotFound(
      await updateJournalEntry(db, {
        userId,
        entryId,
        content,
        promptText: promptText === undefined ? undefined : promptText || null,
      }),
      "That page",
    ),
});

/** Deletes the page with its event. */
export const DELETE = apiRoute({
  input: EntryIdSchema,
  forgets: ["journals", "events"],
  handle: async ({ userId, input: { entryId } }) =>
    orNotFound(await deleteJournalEntry(db, { userId, entryId }), "That page"),
});
