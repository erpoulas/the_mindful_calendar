import { z } from "zod";
import { apiRoute, orNotFound } from "@/lib/api-route";
import { db } from "@/lib/db";
import { dueDateFromInput } from "@/lib/project-due-date";
import { ProjectChangeSchema } from "@/lib/project-schemas";
import { completeProject, deleteProject, pauseProject, resumeProject, updateProject } from "@/lib/projects";

const ProjectIdSchema = z.object({ projectId: z.string().min(1) });

const changeStatus = { ACTIVE: resumeProject, PAUSED: pauseProject, COMPLETED: completeProject };

/** One field from the project's page, its intentions, or its status. */
export const PATCH = apiRoute({
  input: ProjectChangeSchema.and(ProjectIdSchema),
  forgets: ["projects"],
  handle: async ({ userId, input: { projectId, ...change } }) => {
    const mine = { userId, projectId };
    const saved =
      "status" in change
        ? await changeStatus[change.status](db, mine)
        : "dueDate" in change
          ? await updateProject(db, { ...mine, dueDate: dueDateFromInput(change.dueDate) })
          : await updateProject(db, { ...mine, ...change });
    return orNotFound(saved, "That project");
  },
});

/** Deletes the project and its tasks; its calendar sessions stay, unlinked. */
export const DELETE = apiRoute({
  input: ProjectIdSchema,
  forgets: ["projects", "events"],
  handle: async ({ userId, input: { projectId } }) =>
    orNotFound(await deleteProject(db, { userId, projectId }), "That project"),
});
