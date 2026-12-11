import { NewAffirmationSchema } from "@/lib/affirmation-schemas";
import { addAffirmation } from "@/lib/affirmations";
import { readAffirmationsBoard } from "@/lib/affirmations-board";
import { apiRoute } from "@/lib/api-route";
import { db } from "@/lib/db";

/** The list and today's affirmation, for the browser's store. */
export const GET = apiRoute({
  handle: ({ userId }) => readAffirmationsBoard(userId),
});

/** Adds one to the list. */
export const POST = apiRoute({
  input: NewAffirmationSchema,
  forgets: ["affirmations"],
  handle: ({ userId, input }) => addAffirmation(db, { userId, ...input }),
});
