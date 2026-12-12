import { apiRoute } from "@/lib/api-route";
import { db } from "@/lib/db";
import { NewPostItSchema } from "@/lib/post-it-schemas";
import { createPostIt } from "@/lib/post-its";
import { storedPostIts } from "@/lib/stored-reads";

// Post-its are mirrored on the "Post-its" quick list, so saves that change
// one also forget "quickLists".

/** Every post-it, in board order, for the browser's store. */
export const GET = apiRoute({
  handle: ({ userId }) => storedPostIts(userId),
});

/** Adds a post-it at the end of the board. */
export const POST = apiRoute({
  input: NewPostItSchema,
  forgets: ["postIts", "quickLists"],
  handle: ({ userId, input }) => createPostIt(db, { userId, ...input }),
});
