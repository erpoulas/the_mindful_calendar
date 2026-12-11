import { z } from "zod";
import { ApiError, apiRoute, orNotFound } from "@/lib/api-route";
import { db } from "@/lib/db";
import { IntentionChangeSchema } from "@/lib/intention-schemas";
import { deleteIntention, JournalIntentionLockedError, setIntentionColor, updateIntention } from "@/lib/intentions";

const IntentionIdSchema = z.object({ intentionId: z.string().min(1) });

/** A new name and color, or just a color. Events are drawn in its color, so they're forgotten too. */
export const PATCH = apiRoute({
  input: IntentionChangeSchema.and(IntentionIdSchema),
  forgets: ["intentions", "events"],
  handle: async ({ userId, input }) => {
    const { intentionId } = input;
    const saved =
      "name" in input
        ? await updateIntention(db, { userId, intentionId, name: input.name, color: input.color })
        : await setIntentionColor(db, { userId, intentionId, color: input.color });
    return orNotFound(saved, "That intention");
  },
});

/** Deletes it; events, projects and dopamine-menu items tagged with it lose the tag. */
export const DELETE = apiRoute({
  input: IntentionIdSchema,
  forgets: ["intentions", "events", "projects", "dopamineMenu"],
  handle: async ({ userId, input: { intentionId } }) => {
    try {
      return orNotFound(await deleteIntention(db, { userId, intentionId }), "That intention");
    } catch (error) {
      if (error instanceof JournalIntentionLockedError) throw new ApiError(400, error.message);
      throw error;
    }
  },
});
