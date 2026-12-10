import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { ProjectFolderTabs } from "@/app/dashboard/overlays/project-folder-tabs";

const projects = [
  { id: "p1", title: "Garden", tasksDone: 2, tasksTotal: 3 },
  { id: "p2", title: "5k", tasksDone: 0, tasksTotal: 0 },
];

describe("ProjectFolderTabs", () => {
  it("gives each project shown a tab, marking the open one, then the + for a new one", () => {
    render(<ProjectFolderTabs projects={projects} showMore={false} open={{ kind: "project", id: "p2" }} />);

    expect(screen.getByRole("link", { name: "Garden" })).toHaveAttribute("href", "/dashboard/projects?id=p1");
    expect(screen.getByRole("link", { name: "5k" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "New project" })).toHaveAttribute("href", "/dashboard/projects?view=new");
  });

  it("adds a More tab before the +, leading to every project and the finished ones", () => {
    const { rerender } = render(<ProjectFolderTabs projects={projects} showMore={false} open={null} />);
    expect(screen.queryByRole("link", { name: "More" })).not.toBeInTheDocument();

    rerender(<ProjectFolderTabs projects={projects} showMore open={{ kind: "all" }} />);
    const more = screen.getByRole("link", { name: "More" });
    expect(more).toHaveAttribute("href", "/dashboard/projects?view=all");
    expect(more).toHaveAttribute("aria-current", "page");
    expect(more.nextElementSibling).toBe(screen.getByRole("link", { name: "New project" }));
  });

  it("draws a small progress ring on tabs whose project has tasks", () => {
    render(<ProjectFolderTabs projects={projects} showMore={false} open={null} />);

    const garden = screen.getByRole("link", { name: "Garden" });
    expect(garden).toHaveAttribute("title", "Garden · 2 of 3 tasks done");
    expect(garden.querySelector("[data-progress-ring]")).toHaveAttribute("data-progress-ring", "67");

    const fiveK = screen.getByRole("link", { name: "5k" });
    expect(fiveK).toHaveAttribute("title", "5k");
    expect(fiveK.querySelector("[data-progress-ring]")).toBeNull();
  });
});
