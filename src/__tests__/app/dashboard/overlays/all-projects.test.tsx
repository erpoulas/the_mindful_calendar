import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { AllProjects } from "@/app/dashboard/overlays/all-projects";

const ACTIVE = [
  { id: "p1", title: "Run a 5k", tasksDone: 2, tasksTotal: 5, due: "Sat, Dec 12, 2026" },
  { id: "p2", title: "Garden", tasksDone: 0, tasksTotal: 0, due: null },
];
const FINISHED = [{ id: "p3", title: "Quilt", endGoal: "A finished quilt", summary: "Finished Nov 26 · 48 days · 10 tasks" }];

describe("AllProjects", () => {
  it("starts with a new project, then every project in progress in the order given, with its progress and due date", () => {
    render(<AllProjects active={ACTIVE} finished={[]} />);

    expect(screen.getByRole("link", { name: "New project" })).toHaveAttribute("href", "/dashboard/projects?view=new");
    const inProgress = within(screen.getByRole("list", { name: "In progress" })).getAllByRole("link");
    expect(inProgress.map((link) => link.getAttribute("href"))).toEqual([
      "/dashboard/projects?id=p1",
      "/dashboard/projects?id=p2",
    ]);
    expect(inProgress[0]).toHaveTextContent("Run a 5k");
    expect(inProgress[0]).toHaveTextContent("2 of 5 tasks");
    expect(inProgress[0]).toHaveTextContent("Due Sat, Dec 12, 2026");
    expect(inProgress[1]).not.toHaveTextContent("Due");
  });

  it("lists the finished projects below, under their own heading", () => {
    render(<AllProjects active={ACTIVE} finished={FINISHED} />);

    expect(screen.getByRole("heading", { name: "Finished" })).toBeInTheDocument();
    const finished = within(screen.getByRole("list", { name: "Finished" })).getByRole("link");
    expect(finished).toHaveAttribute("href", "/dashboard/projects?id=p3");
    expect(finished).toHaveTextContent("48 days");
  });

  it("has no Finished section before anything is finished", () => {
    render(<AllProjects active={ACTIVE} finished={[]} />);

    expect(screen.queryByRole("heading", { name: "Finished" })).not.toBeInTheDocument();
  });
});
