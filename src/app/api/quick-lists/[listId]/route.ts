import { z } from "zod";
import { apiRoute, orNotFound } from "@/lib/api-route";
import { db } from "@/lib/db";
import { CreateQuickListSchema } from "@/lib/quick-list-schemas";
import { deleteQuickList, updateQuickList } from "@/lib/quick-lists";

const ListIdSchema = z.object({ listId: z.string().min(1) });

/** Renames a list. */
export const PATCH = apiRoute({
  input: CreateQuickListSchema.extend(ListIdSchema.shape),
  forgets: ["quickLists"],
  handle: async ({ userId, input: { listId, name } }) =>
    orNotFound(await updateQuickList(db, { userId, quickListId: listId, name }), "That list"),
});

/** Deletes a list and its items; the Post-its list can't be deleted. */
export const DELETE = apiRoute({
  input: ListIdSchema,
  forgets: ["quickLists"],
  handle: async ({ userId, input: { listId } }) =>
    orNotFound(await deleteQuickList(db, { userId, quickListId: listId }), "That list"),
});
