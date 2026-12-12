import { z } from "zod";
import { apiRoute } from "@/lib/api-route";
import { db } from "@/lib/db";
import { markJournalOpened } from "@/lib/journals";

/** Remembers the journal was on screen, for the popup's recent tabs and "More" page. */
export const POST = apiRoute({
  input: z.object({ journalId: z.string().min(1) }),
  forgets: ["journals"],
  handle: async ({ userId, input: { journalId } }) => {
    await markJournalOpened(db, { userId, journalId });
    return null;
  },
});
