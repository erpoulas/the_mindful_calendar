import { z } from "zod";

export const CreateJournalSchema = z.object({
  name: z.string().trim().min(1, "Name is required"),
});

export const AddJournalPromptSchema = z.object({
  text: z.string().trim().min(1, "Prompt text is required"),
});

export const CreateJournalEntrySchema = z.object({
  promptText: z.string().trim().optional(),
  content: z.string().trim().optional(),
  startAt: z.string().trim().optional(),
});

// Each field is left out when the edit doesn't touch it. An empty prompt
// (cleared away) removes it: see updateJournalEntryAction.
export const UpdateJournalEntrySchema = z.object({
  content: z.string().trim().optional(),
  promptText: z.string().trim().optional(),
});

// A journal's repeating writing time. No days picked turns it off.
export const JournalScheduleSchema = z.object({
  weekdays: z.array(z.coerce.number().int().min(1).max(7)),
  startMinutes: z.coerce.number().int().min(0).max(24 * 60 - 1),
  durationMinutes: z.coerce.number().int().min(5).max(12 * 60),
});

// New ones from the browser carry the id it made, so a retried save can't add them twice.
export const NewJournalSchema = CreateJournalSchema.extend({ id: z.uuid().optional() });
export const NewJournalPromptSchema = AddJournalPromptSchema.extend({ id: z.uuid().optional() });
export const NewJournalEntrySchema = z.object({ id: z.uuid().optional(), content: z.string().trim().optional() });

/** Whether deleting a journal also deletes its past pages' events, or leaves them on the calendar. */
export const DeleteJournalSchema = z.object({ pastEvents: z.enum(["delete", "keep"]).default("keep") });
