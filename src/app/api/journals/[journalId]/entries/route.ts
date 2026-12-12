import { z } from "zod";
import { apiRoute, orNotFound } from "@/lib/api-route";
import { db } from "@/lib/db";
import { NewJournalEntrySchema } from "@/lib/journal-schemas";
import { createJournalEntry } from "@/lib/journals";

/**
 * Starts today's page, the first time something is written on it. It also
 * adds an event tagged with the Journal intention (made the first time).
 */
export const POST = apiRoute({
  input: NewJournalEntrySchema.and(z.object({ journalId: z.string().min(1) })),
  forgets: ["journals", "events", "intentions"],
  handle: async ({ userId, input }) => orNotFound(await createJournalEntry(db, { userId, ...input }), "That journal"),
});
