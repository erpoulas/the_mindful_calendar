import { storedProjectsWithTasks, storedSettings } from "./stored-reads";

export type StoredProject = Awaited<ReturnType<typeof storedProjectsWithTasks>>[number];

/** The Project Tracker popup's data, as kept in the browser's store. */
export type ProjectsBoard = {
  projects: StoredProject[];
  /** For "today" (the due-date countdown) and when a project was finished. */
  timeZone: string;
  use24HourClock: boolean;
};

export async function readProjectsBoard(
  userId: string,
  knownSettings?: { timezone: string | null; use24HourClock: boolean },
): Promise<ProjectsBoard> {
  const [projects, settings] = await Promise.all([
    storedProjectsWithTasks(userId),
    knownSettings ?? storedSettings(userId),
  ]);
  return { projects, timeZone: settings.timezone ?? "UTC", use24HourClock: settings.use24HourClock };
}
