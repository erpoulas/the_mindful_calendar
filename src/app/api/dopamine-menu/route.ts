import { apiRoute } from "@/lib/api-route";
import { db } from "@/lib/db";
import { addDopamineMenuItem } from "@/lib/dopamine-menu";
import { readDopamineMenu } from "@/lib/dopamine-menu-board";
import { NewDopamineMenuItemSchema } from "@/lib/dopamine-menu-schemas";

/** The menu and a random suggestion, for the browser's store. */
export const GET = apiRoute({
  handle: ({ userId }) => readDopamineMenu(userId),
});

/** Adds an item, under its course (if any). */
export const POST = apiRoute({
  input: NewDopamineMenuItemSchema,
  forgets: ["dopamineMenu"],
  handle: ({ userId, input }) => addDopamineMenuItem(db, { userId, ...input }),
});
