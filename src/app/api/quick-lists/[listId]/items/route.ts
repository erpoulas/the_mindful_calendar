import { z } from "zod";
import { apiRoute, orNotFound } from "@/lib/api-route";
import { db } from "@/lib/db";
import { NewQuickListItemSchema } from "@/lib/quick-list-schemas";
import { addQuickListItem } from "@/lib/quick-lists";

/** Adds an item; on the Post-its list it's a new post-it too. */
export const POST = apiRoute({
  input: NewQuickListItemSchema.extend({ listId: z.string().min(1) }),
  forgets: ["quickLists", "postIts"],
  handle: async ({ userId, input: { listId, ...item } }) =>
    orNotFound(await addQuickListItem(db, { userId, quickListId: listId, ...item }), "That list"),
});
