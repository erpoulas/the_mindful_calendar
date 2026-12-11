import { z } from "zod";

export const AddAffirmationSchema = z.object({
  text: z.string().trim().min(1, "Text is required"),
});

/** A new one from the browser, with the id it made (so a retried save can't add it twice). */
export const NewAffirmationSchema = AddAffirmationSchema.extend({ id: z.uuid().optional() });

/** Today's affirmation: just for today, or pinned to show every day until unpinned. */
export const SetTodayAffirmationSchema = z.object({
  text: z.string().trim().min(1, "Text is required"),
  pinned: z.boolean(),
});
