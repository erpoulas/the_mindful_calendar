import { z } from "zod";

export const CreateQuickListSchema = z.object({
  name: z.string().trim().min(1, "Name is required"),
});

export const AddQuickListItemSchema = z.object({
  text: z.string().trim().min(1, "Item text is required"),
});

// New ones from the browser carry the id it made, so a retried save can't add them twice.
export const NewQuickListSchema = CreateQuickListSchema.extend({ id: z.uuid().optional() });
export const NewQuickListItemSchema = AddQuickListItemSchema.extend({ id: z.uuid().optional() });

/** An item's new text, or whether it's ticked off. */
export const QuickListItemChangeSchema = AddQuickListItemSchema.or(z.object({ done: z.boolean() }));
