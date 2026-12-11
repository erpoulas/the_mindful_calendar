import { z } from "zod";
import { apiRoute, orNotFound } from "@/lib/api-route";
import { db } from "@/lib/db";
import { NewProjectTaskSchema } from "@/lib/project-schemas";
import { addProjectTask } from "@/lib/projects";

/** Adds a task at the end of the project's list. */
export const POST = apiRoute({
  input: NewProjectTaskSchema.extend({ projectId: z.string().min(1) }),
  forgets: ["projects"],
  handle: async ({ userId, input }) => orNotFound(await addProjectTask(db, { userId, ...input }), "That project"),
});
