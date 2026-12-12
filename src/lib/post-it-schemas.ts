import { z } from "zod";
import { TITLE_MAX_LENGTH } from "./calendar-event-schemas";

// A post-it's text becomes an event title when dragged onto a day, so it's
// held to the same limit (Google Calendar's own event title/summary cap).
export const CreatePostItSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, "Text is required")
    .max(TITLE_MAX_LENGTH, `Keep it under ${TITLE_MAX_LENGTH} characters`),
});

// New ones from the browser carry the id it made, so a retried save can't add them twice.
export const NewPostItSchema = CreatePostItSchema.extend({ id: z.uuid().optional() });

/** Every post-it's id, in the order they now sit on the board. */
export const PostItOrderSchema = z.object({ orderedIds: z.array(z.string().min(1)) });
