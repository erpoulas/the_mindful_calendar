import { apiRoute } from "@/lib/api-route";
import { db } from "@/lib/db";
import { NewIntentionSchema } from "@/lib/intention-schemas";
import { createIntention } from "@/lib/intentions";
import { storedIntentions } from "@/lib/stored-reads";

/** The user's intentions, for the browser's store (names and colors for tags and pickers). */
export const GET = apiRoute({
  handle: ({ userId }) => storedIntentions(userId),
});

export const POST = apiRoute({
  input: NewIntentionSchema,
  forgets: ["intentions"],
  handle: ({ userId, input }) => createIntention(db, { userId, ...input }),
});
