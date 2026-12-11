import { z } from "zod";
import { apiRoute, orNotFound } from "@/lib/api-route";
import { db } from "@/lib/db";
import { promoteQuickListItemToPostIt } from "@/lib/post-its";

/** Moves an item off its list onto the post-its (and so onto the Post-its list). */
export const POST = apiRoute({
  input: z.object({ itemId: z.string().min(1) }),
  forgets: ["postIts", "quickLists"],
  handle: async ({ userId, input: { itemId } }) =>
    orNotFound(await promoteQuickListItemToPostIt(db, { userId, itemId }), "That item"),
});
