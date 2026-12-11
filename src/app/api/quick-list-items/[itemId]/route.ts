import { z } from "zod";
import { apiRoute, orNotFound } from "@/lib/api-route";
import { db } from "@/lib/db";
import { QuickListItemChangeSchema } from "@/lib/quick-list-schemas";
import { deleteQuickListItem, setQuickListItemDone, updateQuickListItemText } from "@/lib/quick-lists";

const ItemIdSchema = z.object({ itemId: z.string().min(1) });

/** New text (the post-it's too, on the Post-its list), or ticked off or back on. */
export const PATCH = apiRoute({
  input: QuickListItemChangeSchema.and(ItemIdSchema),
  forgets: ["quickLists", "postIts"],
  handle: async ({ userId, input }) => {
    const { itemId } = input;
    const saved =
      "text" in input
        ? await updateQuickListItemText(db, { userId, itemId, text: input.text })
        : await setQuickListItemDone(db, { userId, itemId, done: input.done });
    return orNotFound(saved, "That item");
  },
});

/** Deletes the item, and its post-it if it has one. */
export const DELETE = apiRoute({
  input: ItemIdSchema,
  forgets: ["quickLists", "postIts"],
  handle: async ({ userId, input: { itemId } }) =>
    orNotFound(await deleteQuickListItem(db, { userId, itemId }), "That item"),
});
