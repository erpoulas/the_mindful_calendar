import { z } from "zod";

export const CreateProjectSchema = z.object({
  title: z.string().trim().min(1, "Title is required"),
  endGoal: z.string().trim().min(1, "End goal is required"),
  intentionIds: z.array(z.string()).min(1, "Pick at least one intention"),
  dueDate: z.string().trim().optional(),
});

// New ones from the browser carry the id it made, so a retried save can't add them twice.
export const NewProjectSchema = CreateProjectSchema.extend({ id: z.uuid().optional() });

export const PROJECT_STATUSES = ["ACTIVE", "PAUSED", "COMPLETED"] as const;

/** One change to a project: a field typed on its page, its intentions, or its status. */
export const ProjectChangeSchema = CreateProjectSchema.pick({ title: true })
  .or(CreateProjectSchema.pick({ endGoal: true }))
  .or(CreateProjectSchema.pick({ intentionIds: true }))
  // A date box's value ("2026-10-12"); empty clears it.
  .or(z.object({ dueDate: z.string().trim() }))
  .or(z.object({ status: z.enum(PROJECT_STATUSES) }));

export const NewProjectTaskSchema = z.object({
  id: z.uuid().optional(),
  text: z.string().trim().min(1, "Task text is required"),
});

/** A task's new text, or whether it's ticked off. */
export const ProjectTaskChangeSchema = NewProjectTaskSchema.pick({ text: true }).or(z.object({ done: z.boolean() }));
