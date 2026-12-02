import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { ProjectSessions } from "@/app/dashboard/overlays/project-sessions";

const recent = [{ id: "e1", label: "Tue, Nov 24 · 1h 30m · Dig beds", href: "/dashboard/event?view=edit&id=e1" }];
const upcoming = [{ id: "e2", label: "Thu, Dec 3 · 3 PM · Buy seeds", href: "/dashboard/event?view=edit&id=e2" }];

describe("ProjectSessions", () => {
  it("folds the sessions away under the progress line until you open it", () => {
    render(
      <ProjectSessions recent={recent} upcoming={upcoming}>
        <span>2 of 4 tasks</span>
      </ProjectSessions>,
    );

    const fold = screen.getByText("2 of 4 tasks").closest("details")!;
    expect(fold).not.toHaveAttribute("open");
    expect(screen.getByRole("link", { name: "Tue, Nov 24 · 1h 30m · Dig beds" })).toHaveAttribute(
      "href",
      "/dashboard/event?view=edit&id=e1",
    );
    expect(screen.getByText("Coming up")).toBeInTheDocument();
    expect(screen.getByText("Recent")).toBeInTheDocument();
  });

  it("is just the progress line when there are no sessions", () => {
    const { container } = render(
      <ProjectSessions recent={[]} upcoming={[]}>
        <span>2 of 4 tasks</span>
      </ProjectSessions>,
    );

    expect(container.querySelector("details")).toBeNull();
    expect(screen.getByText("2 of 4 tasks")).toBeInTheDocument();
  });

  it("leaves out a heading with nothing under it", () => {
    render(
      <ProjectSessions recent={recent} upcoming={[]}>
        <span>2 of 4 tasks</span>
      </ProjectSessions>,
    );

    expect(screen.queryByText("Coming up")).not.toBeInTheDocument();
  });
});
