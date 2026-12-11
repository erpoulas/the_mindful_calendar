import { z } from "zod";
import { apiRoute } from "@/lib/api-route";
import { db } from "@/lib/db";
import { markQuickListOpened } from "@/lib/quick-lists";

/** Remembers the list was on screen, for the popup's recent tabs and "More" page. */
export const POST = apiRoute({
  input: z.object({ listId: z.string().min(1) }),
  forgets: ["quickLists"],
  handle: async ({ userId, input: { listId } }) => {
    await markQuickListOpened(db, { userId, quickListId: listId });
    return null;
  },
});
