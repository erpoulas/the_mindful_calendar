import { z } from "zod";
import { INTENTION_COLOR_KEYS } from "./intention-colors";

export const CreateIntentionSchema = z.object({
  name: z.string().trim().min(1, "Name is required"),
  // Only Google Calendar's colors, so synced events keep their color there.
  color: z.enum(INTENTION_COLOR_KEYS, "Pick one of the colors").optional(),
});

/** A new one from the browser, with the id it made (so a retried save can't add it twice). */
export const NewIntentionSchema = CreateIntentionSchema.extend({ id: z.uuid().optional() });

/** A new name (and color) from the edit form, or just a color (null for none) from the list's color dot. */
export const IntentionChangeSchema = CreateIntentionSchema.or(
  z.object({ color: CreateIntentionSchema.shape.color.unwrap().nullable() }),
);
