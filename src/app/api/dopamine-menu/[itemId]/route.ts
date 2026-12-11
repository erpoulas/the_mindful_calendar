import { z } from "zod";
import { apiRoute, orNotFound } from "@/lib/api-route";
import { db } from "@/lib/db";
import {
  deleteDopamineMenuItem,
  setDopamineMenuItemCourse,
  setDopamineMenuItemIntention,
  updateDopamineMenuItemText,
} from "@/lib/dopamine-menu";
import { DopamineMenuItemChangeSchema } from "@/lib/dopamine-menu-schemas";

const ItemIdSchema = z.object({ itemId: z.string().min(1) });

/** New text, an intention, or a course. */
export const PATCH = apiRoute({
  input: DopamineMenuItemChangeSchema.and(ItemIdSchema),
  forgets: ["dopamineMenu"],
  handle: async ({ userId, input }) => {
    const { itemId } = input;
    const saved =
      "text" in input
        ? await updateDopamineMenuItemText(db, { userId, itemId, text: input.text })
        : "intentionId" in input
          ? await setDopamineMenuItemIntention(db, { userId, itemId, intentionId: input.intentionId })
          : await setDopamineMenuItemCourse(db, { userId, itemId, course: input.course });
    return orNotFound(saved, "That item");
  },
});

export const DELETE = apiRoute({
  input: ItemIdSchema,
  forgets: ["dopamineMenu"],
  handle: async ({ userId, input: { itemId } }) =>
    orNotFound(await deleteDopamineMenuItem(db, { userId, itemId }), "That item"),
});
