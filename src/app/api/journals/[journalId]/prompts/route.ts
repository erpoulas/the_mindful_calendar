import { z } from "zod";
import { apiRoute, orNotFound } from "@/lib/api-route";
import { db } from "@/lib/db";
import { NewJournalPromptSchema } from "@/lib/journal-schemas";
import { addJournalPrompt } from "@/lib/journals";

/** Saves a prompt to the journal. */
export const POST = apiRoute({
  input: NewJournalPromptSchema.and(z.object({ journalId: z.string().min(1) })),
  forgets: ["journals"],
  handle: async ({ userId, input }) => orNotFound(await addJournalPrompt(db, { userId, ...input }), "That journal"),
});
