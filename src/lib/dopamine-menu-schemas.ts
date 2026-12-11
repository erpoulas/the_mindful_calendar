import { z } from "zod";
import { DOPAMINE_COURSES } from "./dopamine-courses";

/** A course, or "" (or nothing) for none. */
export const DopamineCourseSchema = z
  .enum(DOPAMINE_COURSES)
  .or(z.literal(""))
  .nullish()
  .transform((course) => course || null);

export const AddDopamineMenuItemSchema = z.object({
  text: z.string().trim().min(1, "Text is required"),
  course: DopamineCourseSchema,
});

/** A new item from the browser, with the id it made (so a retried save can't add it twice). */
export const NewDopamineMenuItemSchema = AddDopamineMenuItemSchema.extend({ id: z.uuid().optional() });

/** One change to an item: new text, an intention (null clears it), or a course (null: Anytime). */
export const DopamineMenuItemChangeSchema = AddDopamineMenuItemSchema.pick({ text: true })
  .or(z.object({ intentionId: z.string().min(1).nullable() }))
  .or(z.object({ course: z.enum(DOPAMINE_COURSES).nullable() }));
