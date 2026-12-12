import { apiRoute } from "@/lib/api-route";
import { db } from "@/lib/db";
import { PostItOrderSchema } from "@/lib/post-it-schemas";
import { reorderPostIts } from "@/lib/post-its";

/** The board's new order after a drag (the Post-its list keeps its own). */
export const PUT = apiRoute({
  input: PostItOrderSchema,
  forgets: ["postIts"],
  handle: async ({ userId, input: { orderedIds } }) => {
    await reorderPostIts(db, { userId, orderedIds });
    return null;
  },
});
