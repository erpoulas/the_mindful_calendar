import { z } from "zod";
import { apiRoute, orNotFound } from "@/lib/api-route";
import { db } from "@/lib/db";
import { deleteJournalPrompt } from "@/lib/journals";

/** Deletes a saved prompt (pages that used it keep their copy). */
export const DELETE = apiRoute({
  input: z.object({ promptId: z.string().min(1) }),
  forgets: ["journals"],
  handle: async ({ userId, input: { promptId } }) =>
    orNotFound(await deleteJournalPrompt(db, { userId, promptId }), "That prompt"),
});
