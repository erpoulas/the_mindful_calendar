import { apiRoute } from "@/lib/api-route";
import { db } from "@/lib/db";
import { NewJournalSchema } from "@/lib/journal-schemas";
import { createJournal } from "@/lib/journals";
import { storedJournals } from "@/lib/stored-reads";

/** Every journal, most recently opened first, for the browser's store. */
export const GET = apiRoute({
  handle: ({ userId }) => storedJournals(userId),
});

/** Starts a journal. */
export const POST = apiRoute({
  input: NewJournalSchema,
  forgets: ["journals"],
  handle: ({ userId, input }) => createJournal(db, { userId, ...input }),
});
