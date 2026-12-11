import { z } from "zod";
import { AddAffirmationSchema } from "@/lib/affirmation-schemas";
import { deleteAffirmation, updateAffirmationText } from "@/lib/affirmations";
import { apiRoute, orNotFound } from "@/lib/api-route";
import { db } from "@/lib/db";

const AffirmationIdSchema = z.object({ affirmationId: z.string().min(1) });

/** Saves an affirmation's edited text. */
export const PATCH = apiRoute({
  input: AddAffirmationSchema.extend(AffirmationIdSchema.shape),
  forgets: ["affirmations"],
  handle: async ({ userId, input }) =>
    orNotFound(await updateAffirmationText(db, { userId, ...input }), "That affirmation"),
});

/** Takes one off the list. */
export const DELETE = apiRoute({
  input: AffirmationIdSchema,
  forgets: ["affirmations"],
  handle: async ({ userId, input }) =>
    orNotFound(await deleteAffirmation(db, { userId, ...input }), "That affirmation"),
});
