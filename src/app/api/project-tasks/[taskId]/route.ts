import { z } from "zod";
import { apiRoute, orNotFound } from "@/lib/api-route";
import { db } from "@/lib/db";
import { ProjectTaskChangeSchema } from "@/lib/project-schemas";
import { deleteProjectTask, setProjectTaskDone, updateProjectTaskText } from "@/lib/projects";

const TaskIdSchema = z.object({ taskId: z.string().min(1) });

/** New text, or ticked off or back on. */
export const PATCH = apiRoute({
  input: ProjectTaskChangeSchema.and(TaskIdSchema),
  forgets: ["projects"],
  handle: async ({ userId, input }) => {
    const { taskId } = input;
    const saved =
      "text" in input
        ? await updateProjectTaskText(db, { userId, taskId, text: input.text })
        : await setProjectTaskDone(db, { userId, taskId, done: input.done });
    return orNotFound(saved, "That task");
  },
});

export const DELETE = apiRoute({
  input: TaskIdSchema,
  forgets: ["projects"],
  handle: async ({ userId, input: { taskId } }) =>
    orNotFound(await deleteProjectTask(db, { userId, taskId }), "That task"),
});
