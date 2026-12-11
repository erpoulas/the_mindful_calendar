import type { DbClient } from "./db";

export async function createProject(
  client: DbClient,
  data: {
    userId: string;
    /** Made in the browser; saving again with it returns the first copy. */
    id?: string;
    title: string;
    endGoal: string;
    intentionIds: string[];
    dueDate?: Date;
    starterTasks?: string[];
  },
) {
  if (data.intentionIds.length === 0) {
    throw new Error("A project must serve at least one intention");
  }
  if (data.id) {
    const existing = await client.project.findFirst({
      where: { id: data.id, userId: data.userId },
      include: { intentions: true, tasks: true },
    });
    if (existing) return existing;
  }

  return client.project.create({
    data: {
      id: data.id,
      userId: data.userId,
      title: data.title,
      endGoal: data.endGoal,
      dueDate: data.dueDate,
      intentions: {
        create: data.intentionIds.map((intentionId) => ({ intentionId })),
      },
      tasks: data.starterTasks
        ? { create: data.starterTasks.map((text, order) => ({ text, order })) }
        : undefined,
    },
    include: { intentions: true, tasks: true },
  });
}

/**
 * Each project with how many tasks it has (`tasksTotal`) and how many are
 * ticked off (`tasksDone`), for the tabs' progress rings and the Finished
 * shelf.
 */
export async function listProjects(client: DbClient, userId: string) {
  const projects = await client.project.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
    // Prisma can't count all tasks and done tasks in one go, so read just
    // each task's done flag and count here.
    include: { tasks: { select: { done: true } } },
  });
  return projects.map(({ tasks, ...project }) => ({
    ...project,
    tasksDone: tasks.filter((task) => task.done).length,
    tasksTotal: tasks.length,
  }));
}

/** Every project with its intentions and tasks in order, for the browser's store. */
export async function listProjectsWithTasks(client: DbClient, userId: string) {
  const projects = await client.project.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      title: true,
      endGoal: true,
      status: true,
      dueDate: true,
      createdAt: true,
      completedAt: true,
      intentions: { select: { intentionId: true } },
      tasks: { select: { id: true, text: true, done: true, completedAt: true }, orderBy: { order: "asc" } },
    },
  });
  return projects.map(({ intentions, ...project }) => ({
    ...project,
    intentionIds: intentions.map((link) => link.intentionId),
  }));
}

/**
 * The timed calendar events linked to the user's projects: the sessions of
 * work that add up to a project's "time put in" and fill its session list
 * (the title names each one; journalEntry says where clicking it leads, as
 * on the calendar). All-day and untimed events
 * have no length, so they're left out. Times are wall-clock, like all event
 * times (see AGENTS.md).
 */
export async function listProjectSessions(client: DbClient, userId: string) {
  const events = await client.calendarEvent.findMany({
    where: {
      userId,
      projectId: { not: null },
      isAllDay: false,
      startAt: { not: null },
      endAt: { not: null },
    },
    select: {
      id: true,
      title: true,
      projectId: true,
      startAt: true,
      endAt: true,
      journalEntry: { select: { journalId: true } },
    },
    orderBy: { startAt: "asc" },
  });
  // The filter above rules out the nulls; this tells TypeScript so.
  return events.map((event) => ({
    ...event,
    projectId: event.projectId!,
    startAt: event.startAt!,
    endAt: event.endAt!,
  }));
}

export async function getProjectDetail(
  client: DbClient,
  params: { userId: string; projectId: string },
) {
  return client.project.findFirst({
    where: { id: params.projectId, userId: params.userId },
    include: {
      intentions: true,
      tasks: { orderBy: { order: "asc" } },
    },
  });
}

/**
 * Changes only the fields given, so the popup can save one field at a time
 * (just the end goal, just the intentions...). `dueDate: null` clears it.
 */
export async function updateProject(
  client: DbClient,
  params: {
    userId: string;
    projectId: string;
    title?: string;
    endGoal?: string;
    intentionIds?: string[];
    dueDate?: Date | null;
  },
) {
  if (params.intentionIds?.length === 0) {
    throw new Error("A project must serve at least one intention");
  }

  const project = await client.project.findFirst({
    where: { id: params.projectId, userId: params.userId },
  });
  if (!project) return null;

  return client.project.update({
    where: { id: project.id },
    data: {
      title: params.title,
      endGoal: params.endGoal,
      dueDate: params.dueDate,
      intentions: params.intentionIds && {
        deleteMany: {},
        create: params.intentionIds.map((intentionId) => ({ intentionId })),
      },
    },
    include: { intentions: true, tasks: { orderBy: { order: "asc" } } },
  });
}

export async function deleteProject(
  client: DbClient,
  params: { userId: string; projectId: string },
) {
  const project = await client.project.findFirst({
    where: { id: params.projectId, userId: params.userId },
  });
  if (!project) return null;

  await client.project.delete({ where: { id: project.id } });
  return project;
}

export async function addProjectTask(
  client: DbClient,
  params: { userId: string; projectId: string; text: string; id?: string },
) {
  const project = await client.project.findFirst({
    where: { id: params.projectId, userId: params.userId },
  });
  if (!project) return null;
  if (params.id) {
    const existing = await client.projectTask.findFirst({ where: { id: params.id, projectId: project.id } });
    if (existing) return existing;
  }

  const lastTask = await client.projectTask.findFirst({
    where: { projectId: params.projectId },
    orderBy: { order: "desc" },
  });

  return client.projectTask.create({
    data: {
      id: params.id,
      projectId: params.projectId,
      text: params.text,
      order: (lastTask?.order ?? -1) + 1,
    },
  });
}

export async function pauseProject(
  client: DbClient,
  params: { userId: string; projectId: string },
) {
  const project = await client.project.findFirst({
    where: { id: params.projectId, userId: params.userId },
  });
  if (!project) return null;

  return client.project.update({
    where: { id: project.id },
    data: { status: "PAUSED" },
  });
}

export async function resumeProject(
  client: DbClient,
  params: { userId: string; projectId: string },
) {
  const project = await client.project.findFirst({
    where: { id: params.projectId, userId: params.userId },
  });
  if (!project) return null;

  return client.project.update({
    where: { id: project.id },
    data: { status: "ACTIVE" },
  });
}

export async function completeProject(
  client: DbClient,
  params: { userId: string; projectId: string },
) {
  const project = await client.project.findFirst({
    where: { id: params.projectId, userId: params.userId },
  });
  if (!project) return null;

  return client.project.update({
    where: { id: project.id },
    data: { status: "COMPLETED", completedAt: new Date() },
  });
}

export async function toggleProjectTask(
  client: DbClient,
  params: { userId: string; taskId: string },
) {
  const task = await client.projectTask.findFirst({
    where: { id: params.taskId, project: { userId: params.userId } },
  });
  if (!task) return null;

  return client.projectTask.update({
    where: { id: task.id },
    data: { done: !task.done, completedAt: !task.done ? new Date() : null },
  });
}

/** Ticks a task off or back on; saving the same again changes nothing. */
export async function setProjectTaskDone(
  client: DbClient,
  params: { userId: string; taskId: string; done: boolean },
) {
  const task = await client.projectTask.findFirst({
    where: { id: params.taskId, project: { userId: params.userId } },
  });
  if (!task) return null;
  if (task.done === params.done) return task;

  return client.projectTask.update({
    where: { id: task.id },
    data: { done: params.done, completedAt: params.done ? new Date() : null },
  });
}

export async function updateProjectTaskText(
  client: DbClient,
  params: { userId: string; taskId: string; text: string },
) {
  const task = await client.projectTask.findFirst({
    where: { id: params.taskId, project: { userId: params.userId } },
  });
  if (!task) return null;

  return client.projectTask.update({
    where: { id: task.id },
    data: { text: params.text },
  });
}

/** Removes one task; returns null if it isn't this user's. */
export async function deleteProjectTask(
  client: DbClient,
  params: { userId: string; taskId: string },
) {
  const task = await client.projectTask.findFirst({
    where: { id: params.taskId, project: { userId: params.userId } },
  });
  if (!task) return null;

  return client.projectTask.delete({ where: { id: task.id } });
}
