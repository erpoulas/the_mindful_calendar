import { apiRoute } from "@/lib/api-route";
import { db } from "@/lib/db";
import { NewQuickListSchema } from "@/lib/quick-list-schemas";
import { createQuickList } from "@/lib/quick-lists";
import { storedQuickListsWithItems } from "@/lib/stored-reads";

/** Every list with its items, for the browser's store. */
export const GET = apiRoute({
  handle: ({ userId }) => storedQuickListsWithItems(userId),
});

/** Starts a new list. */
export const POST = apiRoute({
  input: NewQuickListSchema,
  forgets: ["quickLists"],
  handle: ({ userId, input }) => createQuickList(db, { userId, ...input }),
});
