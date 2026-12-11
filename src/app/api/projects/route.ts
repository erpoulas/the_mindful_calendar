import { apiRoute } from "@/lib/api-route";
import { db } from "@/lib/db";
import { dueDateFromInput } from "@/lib/project-due-date";
import { NewProjectSchema } from "@/lib/project-schemas";
import { createProject } from "@/lib/projects";
import { readProjectsBoard } from "@/lib/projects-board";

/** Every project with its tasks, for the browser's store. */
export const GET = apiRoute({
  handle: ({ userId }) => readProjectsBoard(userId),
});

/** Starts a project from the blank page. */
export const POST = apiRoute({
  input: NewProjectSchema,
  forgets: ["projects"],
  handle: ({ userId, input: { dueDate, ...details } }) =>
    createProject(db, { userId, ...details, dueDate: dueDateFromInput(dueDate ?? "") ?? undefined }),
});
