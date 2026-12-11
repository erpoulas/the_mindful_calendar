import { describe, expect, it } from "vitest";
import { withRollback } from "@/test/withRollback";
import { createCalendarEvent } from "@/lib/calendar-events";
import { createIntention } from "@/lib/intentions";
import {
  addProjectTask,
  completeProject,
  createProject,
  deleteProject,
  deleteProjectTask,
  getProjectDetail,
  listProjects,
  listProjectSessions,
  listProjectsWithTasks,
  pauseProject,
  resumeProject,
  setProjectTaskDone,
  toggleProjectTask,
  updateProject,
  updateProjectTaskText,
} from "@/lib/projects";

describe("createProject", () => {
  it("creates a project with the required fields", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, { userId: "test-user-1", name: "Health" });

      const project = await createProject(tx, {
        userId: "test-user-1",
        title: "Train for a 5k",
        endGoal: "Run the Cedar Falls 5k on Oct 12",
        intentionIds: [intention.id],
      });

      expect(project.title).toBe("Train for a 5k");
      expect(project.endGoal).toBe("Run the Cedar Falls 5k on Oct 12");
      expect(project.status).toBe("ACTIVE");
      expect(project.dueDate).toBeNull();
      expect(project.intentions.map((pi) => pi.intentionId)).toEqual([intention.id]);
      expect(project.tasks).toEqual([]);
    });
  });

  it("links multiple intentions when more than one is given", async () => {
    await withRollback(async (tx) => {
      const health = await createIntention(tx, { userId: "test-user-1", name: "Health" });
      const family = await createIntention(tx, { userId: "test-user-1", name: "Family" });

      const project = await createProject(tx, {
        userId: "test-user-1",
        title: "Weekly family walk",
        endGoal: "n/a",
        intentionIds: [health.id, family.id],
      });

      expect(project.intentions.map((pi) => pi.intentionId).sort()).toEqual(
        [health.id, family.id].sort(),
      );
    });
  });

  it("creates starter tasks in order when provided", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, { userId: "test-user-1", name: "Creativity" });

      const project = await createProject(tx, {
        userId: "test-user-1",
        title: "Learn guitar",
        endGoal: "Play one full song start to finish",
        intentionIds: [intention.id],
        starterTasks: ["Learn G, C, D chords", "Learn 3 songs"],
      });

      expect(project.tasks.map((t) => t.text)).toEqual([
        "Learn G, C, D chords",
        "Learn 3 songs",
      ]);
      expect(project.tasks.every((t) => t.done === false)).toBe(true);
    });
  });

  it("stores an optional due date when provided", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, { userId: "test-user-1", name: "Career" });
      const dueDate = new Date("2026-09-30T00:00:00Z");

      const project = await createProject(tx, {
        userId: "test-user-1",
        title: "Job search",
        endGoal: "Accept a job offer",
        intentionIds: [intention.id],
        dueDate,
      });

      expect(project.dueDate).toEqual(dueDate);
    });
  });

  it("rejects creating a project with no intentions", async () => {
    await withRollback(async (tx) => {
      await expect(
        createProject(tx, {
          userId: "test-user-1",
          title: "No intention project",
          endGoal: "n/a",
          intentionIds: [],
        }),
      ).rejects.toThrow();
    });
  });
});

describe("listProjects", () => {
  it("returns an empty list for a user with no projects", async () => {
    await withRollback(async (tx) => {
      const result = await listProjects(tx, "test-user-1");
      expect(result).toEqual([]);
    });
  });

  it("returns all of the given user's projects", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, { userId: "test-user-1", name: "Health" });
      await createProject(tx, {
        userId: "test-user-1",
        title: "Train for a 5k",
        endGoal: "Run the race",
        intentionIds: [intention.id],
      });
      await createProject(tx, {
        userId: "test-user-1",
        title: "Learn guitar",
        endGoal: "Play a song",
        intentionIds: [intention.id],
      });

      const result = await listProjects(tx, "test-user-1");

      expect(result.map((p) => p.title).sort()).toEqual(["Learn guitar", "Train for a 5k"]);
    });
  });

  it("never returns another user's projects", async () => {
    await withRollback(async (tx) => {
      const mine = await createIntention(tx, { userId: "test-user-1", name: "Health" });
      const theirs = await createIntention(tx, { userId: "test-user-2", name: "Health" });
      await createProject(tx, {
        userId: "test-user-1",
        title: "Mine",
        endGoal: "n/a",
        intentionIds: [mine.id],
      });
      await createProject(tx, {
        userId: "test-user-2",
        title: "Someone else's",
        endGoal: "n/a",
        intentionIds: [theirs.id],
      });

      const result = await listProjects(tx, "test-user-1");

      expect(result.map((p) => p.title)).toEqual(["Mine"]);
    });
  });
});

describe("listProjects: task counts", () => {
  it("counts each project's tasks and how many are ticked off, for the tab rings and the Finished shelf", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, { userId: "test-user-1", name: "Health" });
      const project = await createProject(tx, {
        userId: "test-user-1",
        title: "Garden",
        endGoal: "Grow tomatoes",
        intentionIds: [intention.id],
        starterTasks: ["Buy seeds", "Plant", "Water"],
      });
      await toggleProjectTask(tx, { userId: "test-user-1", taskId: project.tasks[0].id });
      await toggleProjectTask(tx, { userId: "test-user-1", taskId: project.tasks[1].id });

      const [listed] = await listProjects(tx, "test-user-1");

      expect(listed).toMatchObject({ tasksDone: 2, tasksTotal: 3 });
    });
  });
});

describe("listProjectSessions", () => {
  it("returns the timed events linked to the user's projects", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, { userId: "test-user-1", name: "Health" });
      const project = await createProject(tx, {
        userId: "test-user-1",
        title: "Garden",
        endGoal: "Grow tomatoes",
        intentionIds: [intention.id],
      });
      const startAt = new Date("2026-11-24T09:00:00Z");
      const endAt = new Date("2026-11-24T11:00:00Z");
      const event = await createCalendarEvent(tx, {
        userId: "test-user-1",
        title: "Dig beds",
        startAt,
        endAt,
        projectId: project.id,
      });

      const sessions = await listProjectSessions(tx, "test-user-1");

      // id, title and journalEntry let the session list name and open each one.
      expect(sessions).toEqual([
        { id: event.id, title: "Dig beds", projectId: project.id, startAt, endAt, journalEntry: null },
      ]);
    });
  });

  it("leaves out all-day and untimed events, events with no project, and other users' events", async () => {
    await withRollback(async (tx) => {
      const mine = await createIntention(tx, { userId: "test-user-1", name: "Health" });
      const theirs = await createIntention(tx, { userId: "test-user-2", name: "Health" });
      const project = await createProject(tx, {
        userId: "test-user-1",
        title: "Garden",
        endGoal: "Grow tomatoes",
        intentionIds: [mine.id],
      });
      const otherProject = await createProject(tx, {
        userId: "test-user-2",
        title: "Theirs",
        endGoal: "n/a",
        intentionIds: [theirs.id],
      });
      const startAt = new Date("2026-11-24T09:00:00Z");
      const endAt = new Date("2026-11-24T11:00:00Z");
      await createCalendarEvent(tx, {
        userId: "test-user-1",
        title: "Garden day",
        startAt,
        endAt,
        isAllDay: true,
        projectId: project.id,
      });
      await createCalendarEvent(tx, { userId: "test-user-1", title: "Someday", projectId: project.id });
      await createCalendarEvent(tx, { userId: "test-user-1", title: "Dentist", startAt, endAt });
      await createCalendarEvent(tx, {
        userId: "test-user-2",
        title: "Their session",
        startAt,
        endAt,
        projectId: otherProject.id,
      });

      expect(await listProjectSessions(tx, "test-user-1")).toEqual([]);
    });
  });
});

describe("getProjectDetail", () => {
  it("returns null when the project doesn't exist", async () => {
    await withRollback(async (tx) => {
      const result = await getProjectDetail(tx, {
        userId: "test-user-1",
        projectId: "does-not-exist",
      });
      expect(result).toBeNull();
    });
  });

  it("returns null when the project belongs to another user", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, { userId: "test-user-2", name: "Health" });
      const project = await createProject(tx, {
        userId: "test-user-2",
        title: "Someone else's",
        endGoal: "n/a",
        intentionIds: [intention.id],
      });

      const result = await getProjectDetail(tx, {
        userId: "test-user-1",
        projectId: project.id,
      });

      expect(result).toBeNull();
    });
  });

  it("returns the project with its linked intentions", async () => {
    await withRollback(async (tx) => {
      const health = await createIntention(tx, { userId: "test-user-1", name: "Health" });
      const family = await createIntention(tx, { userId: "test-user-1", name: "Family" });
      const project = await createProject(tx, {
        userId: "test-user-1",
        title: "Weekly family walk",
        endGoal: "n/a",
        intentionIds: [health.id, family.id],
      });

      const result = await getProjectDetail(tx, {
        userId: "test-user-1",
        projectId: project.id,
      });

      expect(result?.title).toBe("Weekly family walk");
      expect(result?.intentions.map((pi) => pi.intentionId).sort()).toEqual(
        [health.id, family.id].sort(),
      );
    });
  });

  it("returns tasks ordered by their order field", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, { userId: "test-user-1", name: "Creativity" });
      const project = await createProject(tx, {
        userId: "test-user-1",
        title: "Learn guitar",
        endGoal: "Play one full song start to finish",
        intentionIds: [intention.id],
        starterTasks: ["Learn G, C, D chords", "Learn 3 songs"],
      });

      const result = await getProjectDetail(tx, {
        userId: "test-user-1",
        projectId: project.id,
      });

      expect(result?.tasks.map((t) => t.text)).toEqual([
        "Learn G, C, D chords",
        "Learn 3 songs",
      ]);
    });
  });
});

describe("addProjectTask", () => {
  it("adds a task to the project", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, { userId: "test-user-1", name: "Health" });
      const project = await createProject(tx, {
        userId: "test-user-1",
        title: "Train for a 5k",
        endGoal: "Run the race",
        intentionIds: [intention.id],
      });

      const task = await addProjectTask(tx, {
        userId: "test-user-1",
        projectId: project.id,
        text: "Buy running shoes",
      });

      expect(task?.text).toBe("Buy running shoes");
      expect(task?.done).toBe(false);
    });
  });

  it("appends after existing tasks", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, { userId: "test-user-1", name: "Creativity" });
      const project = await createProject(tx, {
        userId: "test-user-1",
        title: "Learn guitar",
        endGoal: "Play a song",
        intentionIds: [intention.id],
        starterTasks: ["Learn G, C, D chords", "Learn 3 songs"],
      });

      await addProjectTask(tx, {
        userId: "test-user-1",
        projectId: project.id,
        text: "Play for a friend",
      });

      const detail = await getProjectDetail(tx, { userId: "test-user-1", projectId: project.id });
      expect(detail?.tasks.map((t) => t.text)).toEqual([
        "Learn G, C, D chords",
        "Learn 3 songs",
        "Play for a friend",
      ]);
    });
  });

  it("returns null when the project doesn't belong to the user", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, { userId: "test-user-2", name: "Health" });
      const project = await createProject(tx, {
        userId: "test-user-2",
        title: "Someone else's",
        endGoal: "n/a",
        intentionIds: [intention.id],
      });

      const task = await addProjectTask(tx, {
        userId: "test-user-1",
        projectId: project.id,
        text: "Sneaky task",
      });

      expect(task).toBeNull();
    });
  });
});

describe("toggleProjectTask", () => {
  it("marks a not-done task as done", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, { userId: "test-user-1", name: "Health" });
      const project = await createProject(tx, {
        userId: "test-user-1",
        title: "Train for a 5k",
        endGoal: "Run the race",
        intentionIds: [intention.id],
        starterTasks: ["Buy running shoes"],
      });
      const [task] = project.tasks;

      const updated = await toggleProjectTask(tx, { userId: "test-user-1", taskId: task.id });

      expect(updated?.done).toBe(true);
    });
  });

  it("marks a done task as not-done (reversible)", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, { userId: "test-user-1", name: "Health" });
      const project = await createProject(tx, {
        userId: "test-user-1",
        title: "Train for a 5k",
        endGoal: "Run the race",
        intentionIds: [intention.id],
        starterTasks: ["Buy running shoes"],
      });
      const [task] = project.tasks;

      await toggleProjectTask(tx, { userId: "test-user-1", taskId: task.id });
      const revertedBack = await toggleProjectTask(tx, {
        userId: "test-user-1",
        taskId: task.id,
      });

      expect(revertedBack?.done).toBe(false);
    });
  });

  it("returns null when the task's project doesn't belong to the user", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, { userId: "test-user-2", name: "Health" });
      const project = await createProject(tx, {
        userId: "test-user-2",
        title: "Someone else's",
        endGoal: "n/a",
        intentionIds: [intention.id],
        starterTasks: ["Sneaky task"],
      });
      const [task] = project.tasks;

      const result = await toggleProjectTask(tx, { userId: "test-user-1", taskId: task.id });

      expect(result).toBeNull();
    });
  });

  it("stamps completedAt when marking a task done", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, { userId: "test-user-1", name: "Health" });
      const project = await createProject(tx, {
        userId: "test-user-1",
        title: "Train for a 5k",
        endGoal: "Run the race",
        intentionIds: [intention.id],
        starterTasks: ["Buy running shoes"],
      });
      const [task] = project.tasks;

      const updated = await toggleProjectTask(tx, { userId: "test-user-1", taskId: task.id });

      expect(updated?.completedAt).toBeInstanceOf(Date);
    });
  });

  it("clears completedAt when marking a done task not-done again", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, { userId: "test-user-1", name: "Health" });
      const project = await createProject(tx, {
        userId: "test-user-1",
        title: "Train for a 5k",
        endGoal: "Run the race",
        intentionIds: [intention.id],
        starterTasks: ["Buy running shoes"],
      });
      const [task] = project.tasks;

      await toggleProjectTask(tx, { userId: "test-user-1", taskId: task.id });
      const revertedBack = await toggleProjectTask(tx, {
        userId: "test-user-1",
        taskId: task.id,
      });

      expect(revertedBack?.completedAt).toBeNull();
    });
  });
});

describe("pauseProject", () => {
  it("sets an active project's status to PAUSED", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, { userId: "test-user-1", name: "Health" });
      const project = await createProject(tx, {
        userId: "test-user-1",
        title: "Train for a 5k",
        endGoal: "Run the race",
        intentionIds: [intention.id],
      });

      const paused = await pauseProject(tx, { userId: "test-user-1", projectId: project.id });

      expect(paused?.status).toBe("PAUSED");
    });
  });

  it("returns null when the project doesn't belong to the user", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, { userId: "test-user-2", name: "Health" });
      const project = await createProject(tx, {
        userId: "test-user-2",
        title: "Someone else's",
        endGoal: "n/a",
        intentionIds: [intention.id],
      });

      const result = await pauseProject(tx, { userId: "test-user-1", projectId: project.id });

      expect(result).toBeNull();
    });
  });
});

describe("resumeProject", () => {
  it("sets a paused project's status back to ACTIVE", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, { userId: "test-user-1", name: "Health" });
      const project = await createProject(tx, {
        userId: "test-user-1",
        title: "Train for a 5k",
        endGoal: "Run the race",
        intentionIds: [intention.id],
      });
      await pauseProject(tx, { userId: "test-user-1", projectId: project.id });

      const resumed = await resumeProject(tx, { userId: "test-user-1", projectId: project.id });

      expect(resumed?.status).toBe("ACTIVE");
    });
  });

  it("returns null when the project doesn't belong to the user", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, { userId: "test-user-2", name: "Health" });
      const project = await createProject(tx, {
        userId: "test-user-2",
        title: "Someone else's",
        endGoal: "n/a",
        intentionIds: [intention.id],
      });

      const result = await resumeProject(tx, { userId: "test-user-1", projectId: project.id });

      expect(result).toBeNull();
    });
  });
});

describe("completeProject", () => {
  it("marks a project COMPLETED and stamps completedAt", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, { userId: "test-user-1", name: "Health" });
      const project = await createProject(tx, {
        userId: "test-user-1",
        title: "Train for a 5k",
        endGoal: "Run the race",
        intentionIds: [intention.id],
      });

      const completed = await completeProject(tx, {
        userId: "test-user-1",
        projectId: project.id,
      });

      expect(completed?.status).toBe("COMPLETED");
      expect(completed?.completedAt).not.toBeNull();
    });
  });

  it("can complete a paused project too (independent of pause/resume)", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, { userId: "test-user-1", name: "Health" });
      const project = await createProject(tx, {
        userId: "test-user-1",
        title: "Train for a 5k",
        endGoal: "Run the race",
        intentionIds: [intention.id],
      });
      await pauseProject(tx, { userId: "test-user-1", projectId: project.id });

      const completed = await completeProject(tx, {
        userId: "test-user-1",
        projectId: project.id,
      });

      expect(completed?.status).toBe("COMPLETED");
    });
  });

  it("returns null when the project doesn't belong to the user", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, { userId: "test-user-2", name: "Health" });
      const project = await createProject(tx, {
        userId: "test-user-2",
        title: "Someone else's",
        endGoal: "n/a",
        intentionIds: [intention.id],
      });

      const result = await completeProject(tx, { userId: "test-user-1", projectId: project.id });

      expect(result).toBeNull();
    });
  });
});

describe("updateProject", () => {
  it("updates title, end goal, and due date", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, { userId: "test-user-1", name: "Health" });
      const project = await createProject(tx, {
        userId: "test-user-1",
        title: "Train for a 5k",
        endGoal: "Run the race",
        intentionIds: [intention.id],
      });
      const dueDate = new Date("2026-10-12T00:00:00Z");

      const updated = await updateProject(tx, {
        userId: "test-user-1",
        projectId: project.id,
        title: "Train for a 10k",
        endGoal: "Run the Cedar Falls 10k",
        intentionIds: [intention.id],
        dueDate,
      });

      expect(updated?.title).toBe("Train for a 10k");
      expect(updated?.endGoal).toBe("Run the Cedar Falls 10k");
      expect(updated?.dueDate).toEqual(dueDate);
    });
  });

  it("changes only the fields it's given (the popup saves one field at a time)", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, { userId: "test-user-1", name: "Health" });
      const dueDate = new Date("2026-10-12T00:00:00Z");
      const project = await createProject(tx, {
        userId: "test-user-1",
        title: "Train for a 5k",
        endGoal: "Run the race",
        intentionIds: [intention.id],
        dueDate,
      });

      const updated = await updateProject(tx, {
        userId: "test-user-1",
        projectId: project.id,
        endGoal: "Run the Cedar Falls 5k",
      });

      expect(updated?.title).toBe("Train for a 5k");
      expect(updated?.endGoal).toBe("Run the Cedar Falls 5k");
      expect(updated?.dueDate).toEqual(dueDate);
      expect(updated?.intentions.map((pi) => pi.intentionId)).toEqual([intention.id]);
    });
  });

  it("clears the due date when given null", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, { userId: "test-user-1", name: "Health" });
      const project = await createProject(tx, {
        userId: "test-user-1",
        title: "Train for a 5k",
        endGoal: "Run the race",
        intentionIds: [intention.id],
        dueDate: new Date("2026-10-12T00:00:00Z"),
      });

      const updated = await updateProject(tx, {
        userId: "test-user-1",
        projectId: project.id,
        dueDate: null,
      });

      expect(updated?.dueDate).toBeNull();
    });
  });

  it("replaces the linked intentions with the new set", async () => {
    await withRollback(async (tx) => {
      const health = await createIntention(tx, { userId: "test-user-1", name: "Health" });
      const family = await createIntention(tx, { userId: "test-user-1", name: "Family" });
      const project = await createProject(tx, {
        userId: "test-user-1",
        title: "Weekly walk",
        endGoal: "n/a",
        intentionIds: [health.id],
      });

      const updated = await updateProject(tx, {
        userId: "test-user-1",
        projectId: project.id,
        title: project.title,
        endGoal: project.endGoal,
        intentionIds: [family.id],
      });

      expect(updated?.intentions.map((pi) => pi.intentionId)).toEqual([family.id]);
    });
  });

  it("rejects updating to zero intentions", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, { userId: "test-user-1", name: "Health" });
      const project = await createProject(tx, {
        userId: "test-user-1",
        title: "Train for a 5k",
        endGoal: "Run the race",
        intentionIds: [intention.id],
      });

      await expect(
        updateProject(tx, {
          userId: "test-user-1",
          projectId: project.id,
          title: project.title,
          endGoal: project.endGoal,
          intentionIds: [],
        }),
      ).rejects.toThrow();
    });
  });

  it("returns null when the project doesn't belong to the user", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, { userId: "test-user-2", name: "Health" });
      const project = await createProject(tx, {
        userId: "test-user-2",
        title: "Someone else's",
        endGoal: "n/a",
        intentionIds: [intention.id],
      });

      const result = await updateProject(tx, {
        userId: "test-user-1",
        projectId: project.id,
        title: "Hijacked",
        endGoal: "n/a",
        intentionIds: [intention.id],
      });

      expect(result).toBeNull();
    });
  });
});

describe("deleteProject", () => {
  it("deletes the project", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, { userId: "test-user-1", name: "Health" });
      const project = await createProject(tx, {
        userId: "test-user-1",
        title: "Train for a 5k",
        endGoal: "Run the race",
        intentionIds: [intention.id],
      });

      await deleteProject(tx, { userId: "test-user-1", projectId: project.id });

      const result = await getProjectDetail(tx, { userId: "test-user-1", projectId: project.id });
      expect(result).toBeNull();
    });
  });

  it("also deletes its tasks", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, { userId: "test-user-1", name: "Health" });
      const project = await createProject(tx, {
        userId: "test-user-1",
        title: "Train for a 5k",
        endGoal: "Run the race",
        intentionIds: [intention.id],
        starterTasks: ["Buy running shoes"],
      });

      await deleteProject(tx, { userId: "test-user-1", projectId: project.id });

      const tasks = await tx.projectTask.findMany({ where: { projectId: project.id } });
      expect(tasks).toEqual([]);
    });
  });

  it("unlinks (does not delete) calendar events attached to the project", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, { userId: "test-user-1", name: "Health" });
      const project = await createProject(tx, {
        userId: "test-user-1",
        title: "Train for a 5k",
        endGoal: "Run the race",
        intentionIds: [intention.id],
      });
      const event = await createCalendarEvent(tx, {
        userId: "test-user-1",
        title: "Long run",
        projectId: project.id,
      });

      await deleteProject(tx, { userId: "test-user-1", projectId: project.id });

      const survivingEvent = await tx.calendarEvent.findUnique({ where: { id: event.id } });
      expect(survivingEvent).not.toBeNull();
      expect(survivingEvent?.projectId).toBeNull();
    });
  });

  it("returns null when the project doesn't belong to the user", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, { userId: "test-user-2", name: "Health" });
      const project = await createProject(tx, {
        userId: "test-user-2",
        title: "Someone else's",
        endGoal: "n/a",
        intentionIds: [intention.id],
      });

      const result = await deleteProject(tx, { userId: "test-user-1", projectId: project.id });

      expect(result).toBeNull();
    });
  });
});

describe("updateProjectTaskText", () => {
  it("changes a task's text", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, { userId: "test-user-1", name: "Health" });
      const project = await createProject(tx, {
        userId: "test-user-1",
        title: "Garden",
        endGoal: "Grow tomatoes",
        intentionIds: [intention.id],
        starterTasks: ["Buy seeds"],
      });

      const updated = await updateProjectTaskText(tx, {
        userId: "test-user-1",
        taskId: project.tasks[0].id,
        text: "Buy tomato seeds",
      });

      expect(updated?.text).toBe("Buy tomato seeds");
    });
  });

  it("returns null when the task's project doesn't belong to the user", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, { userId: "test-user-2", name: "Health" });
      const project = await createProject(tx, {
        userId: "test-user-2",
        title: "Someone else's",
        endGoal: "n/a",
        intentionIds: [intention.id],
        starterTasks: ["Theirs"],
      });

      const result = await updateProjectTaskText(tx, {
        userId: "test-user-1",
        taskId: project.tasks[0].id,
        text: "Hijacked",
      });

      expect(result).toBeNull();
      const detail = await getProjectDetail(tx, { userId: "test-user-2", projectId: project.id });
      expect(detail?.tasks[0].text).toBe("Theirs");
    });
  });
});

describe("deleteProjectTask", () => {
  it("removes the task and keeps the others", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, { userId: "test-user-1", name: "Health" });
      const project = await createProject(tx, {
        userId: "test-user-1",
        title: "Garden",
        endGoal: "Grow tomatoes",
        intentionIds: [intention.id],
        starterTasks: ["Buy seeds", "Plant"],
      });

      await deleteProjectTask(tx, { userId: "test-user-1", taskId: project.tasks[0].id });

      const detail = await getProjectDetail(tx, { userId: "test-user-1", projectId: project.id });
      expect(detail?.tasks.map((task) => task.text)).toEqual(["Plant"]);
    });
  });

  it("returns null and deletes nothing when the task isn't the user's", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, { userId: "test-user-2", name: "Health" });
      const project = await createProject(tx, {
        userId: "test-user-2",
        title: "Someone else's",
        endGoal: "n/a",
        intentionIds: [intention.id],
        starterTasks: ["Theirs"],
      });

      const result = await deleteProjectTask(tx, { userId: "test-user-1", taskId: project.tasks[0].id });

      expect(result).toBeNull();
      const detail = await getProjectDetail(tx, { userId: "test-user-2", projectId: project.id });
      expect(detail?.tasks).toHaveLength(1);
    });
  });
});

// Ids made in the browser, so a retried save returns the first copy.
const PROJECT_ID = "6f1c2b3a-4d5e-4f60-8a7b-9c0d1e2f3a4b";
const TASK_ID = "7a2d3c4b-5e6f-4071-9b8c-0d1e2f3a4b5c";

describe("saving again with the browser's id", () => {
  it("makes a project only once", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, { userId: "test-user-1", name: "Health" });
      const details = { userId: "test-user-1", id: PROJECT_ID, title: "5k", endGoal: "Run it", intentionIds: [intention.id] };

      const first = await createProject(tx, details);
      const again = await createProject(tx, details);

      expect(first.id).toBe(PROJECT_ID);
      expect(again.id).toBe(PROJECT_ID);
      expect(await listProjects(tx, "test-user-1")).toHaveLength(1);
    });
  });

  it("adds a task only once", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, { userId: "test-user-1", name: "Health" });
      const project = await createProject(tx, { userId: "test-user-1", title: "5k", endGoal: "Run it", intentionIds: [intention.id] });
      const task = { userId: "test-user-1", projectId: project.id, id: TASK_ID, text: "Buy shoes" };

      expect((await addProjectTask(tx, task))?.id).toBe(TASK_ID);
      expect((await addProjectTask(tx, task))?.id).toBe(TASK_ID);

      const detail = await getProjectDetail(tx, { userId: "test-user-1", projectId: project.id });
      expect(detail?.tasks.map((saved) => saved.text)).toEqual(["Buy shoes"]);
    });
  });
});

describe("setProjectTaskDone", () => {
  it("ticks a task off and back on, stamping when it was done, and saving the same twice changes nothing", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, { userId: "test-user-1", name: "Health" });
      const project = await createProject(tx, {
        userId: "test-user-1",
        title: "5k",
        endGoal: "Run it",
        intentionIds: [intention.id],
        starterTasks: ["Buy shoes"],
      });
      const taskId = project.tasks[0].id;

      const done = await setProjectTaskDone(tx, { userId: "test-user-1", taskId, done: true });
      const doneAgain = await setProjectTaskDone(tx, { userId: "test-user-1", taskId, done: true });
      expect(done?.done).toBe(true);
      expect(doneAgain?.completedAt).toEqual(done?.completedAt);

      const undone = await setProjectTaskDone(tx, { userId: "test-user-1", taskId, done: false });
      expect(undone).toMatchObject({ done: false, completedAt: null });
    });
  });

  it("returns null for another user's task", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, { userId: "test-user-2", name: "Health" });
      const project = await createProject(tx, {
        userId: "test-user-2",
        title: "Theirs",
        endGoal: "n/a",
        intentionIds: [intention.id],
        starterTasks: ["Theirs"],
      });

      expect(await setProjectTaskDone(tx, { userId: "test-user-1", taskId: project.tasks[0].id, done: true })).toBeNull();
    });
  });
});

describe("listProjectsWithTasks", () => {
  it("returns each of the user's projects with its intentions and its tasks in order", async () => {
    await withRollback(async (tx) => {
      const health = await createIntention(tx, { userId: "test-user-1", name: "Health" });
      const theirs = await createIntention(tx, { userId: "test-user-2", name: "Health" });
      await createProject(tx, { userId: "test-user-2", title: "Theirs", endGoal: "n/a", intentionIds: [theirs.id] });
      const project = await createProject(tx, {
        userId: "test-user-1",
        title: "5k",
        endGoal: "Run it",
        intentionIds: [health.id],
        starterTasks: ["Buy shoes", "Run 1k"],
      });

      const projects = await listProjectsWithTasks(tx, "test-user-1");

      expect(projects).toHaveLength(1);
      expect(projects[0]).toMatchObject({ id: project.id, title: "5k", endGoal: "Run it", status: "ACTIVE", intentionIds: [health.id] });
      expect(projects[0].tasks.map(({ text, done }) => ({ text, done }))).toEqual([
        { text: "Buy shoes", done: false },
        { text: "Run 1k", done: false },
      ]);
    });
  });
});
