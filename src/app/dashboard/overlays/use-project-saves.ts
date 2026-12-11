"use client";

import type { QueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import { dueDateFromInput } from "@/lib/project-due-date";
import { ProjectsStore, type ProjectStatus } from "@/lib/projects-store";
import { useStoreSave } from "../use-store-save";

const projectsStore = (queryClient: QueryClient) => new ProjectsStore(queryClient);

type NewProject = { id: string; title: string; endGoal: string; intentionIds: string[]; dueDate: string };
/** A field from the project's page; dueDate is a date box's value ("" clears it). */
type ProjectChange = { title: string } | { endGoal: string } | { intentionIds: string[] } | { dueDate: string };
type TaskChange = { text: string } | { done: boolean };

/** Each change in the Project Tracker shows at once and saves in the background. */
export function useProjectSaves() {
  const create = useStoreSave({
    store: projectsStore,
    send: (project: NewProject) => api.post("/api/projects", project),
    show: (store, { dueDate, ...project }) => {
      store.addProject({ ...project, dueDate: dueDateFromInput(dueDate) });
      return project.title;
    },
    failed: (title) => `Couldn't start “${title}”.`,
    offerRetry: true,
  });
  const change = useStoreSave({
    store: projectsStore,
    send: ({ id, change }: { id: string; change: ProjectChange }) => api.patch(`/api/projects/${id}`, change),
    show: (store, { id, change }) => {
      const title = store.findProject(id)?.title ?? "the project";
      store.changeProject(id, "dueDate" in change ? { dueDate: dueDateFromInput(change.dueDate) } : change);
      return title;
    },
    failed: (title) => `Couldn't save your change to “${title}”. It's back as it was.`,
    offerRetry: true,
  });
  const setStatus = useStoreSave({
    store: projectsStore,
    send: ({ id, status }: { id: string; status: ProjectStatus }) => api.patch(`/api/projects/${id}`, { status }),
    show: (store, { id, status }) => {
      store.setStatus(id, status);
      return store.findProject(id)?.title ?? "the project";
    },
    failed: (title) => `Couldn't update “${title}”. It's back as it was.`,
  });
  const remove = useStoreSave({
    store: projectsStore,
    send: (id: string) => api.delete(`/api/projects/${id}`),
    show: (store, id) => {
      const title = store.findProject(id)?.title ?? "the project";
      store.removeProject(id);
      return title;
    },
    failed: (title) => `Couldn't delete “${title}”. It's back.`,
    // Its sessions on the calendar lose their project.
    redrawPage: true,
  });
  const addTask = useStoreSave({
    store: projectsStore,
    send: ({ projectId, ...task }: { projectId: string; id: string; text: string }) =>
      api.post(`/api/projects/${projectId}/tasks`, task),
    show: (store, { projectId, ...task }) => {
      store.addTask(projectId, task);
      return task.text;
    },
    failed: (text) => `Couldn't add “${text}”.`,
    offerRetry: true,
  });
  const changeTask = useStoreSave({
    store: projectsStore,
    send: ({ id, change }: { id: string; change: TaskChange }) => api.patch(`/api/project-tasks/${id}`, change),
    show: (store, { id, change }) => {
      const text = store.findTask(id)?.text ?? "the task";
      store.changeTask(id, change);
      return "text" in change ? change.text : text;
    },
    failed: (text) => `Couldn't save “${text}”. It's back as it was.`,
  });
  const removeTask = useStoreSave({
    store: projectsStore,
    send: (id: string) => api.delete(`/api/project-tasks/${id}`),
    show: (store, id) => {
      const text = store.findTask(id)?.text ?? "the task";
      store.removeTask(id);
      return text;
    },
    failed: (text) => `Couldn't delete “${text}”. It's back on the list.`,
  });

  return {
    /** Starts a project and returns its id, made here so a retried save can't make it twice. */
    createProject: (project: Omit<NewProject, "id">) => {
      const id = crypto.randomUUID();
      create.mutate({ ...project, id });
      return id;
    },
    changeProject: (id: string, projectChange: ProjectChange) => change.mutate({ id, change: projectChange }),
    setStatus: (id: string, status: ProjectStatus) => setStatus.mutate({ id, status }),
    deleteProject: (id: string) => remove.mutate(id),
    addTask: (projectId: string, text: string) => addTask.mutate({ projectId, id: crypto.randomUUID(), text }),
    changeTask: (id: string, taskChange: TaskChange) => changeTask.mutate({ id, change: taskChange }),
    deleteTask: (id: string) => removeTask.mutate(id),
  };
}
