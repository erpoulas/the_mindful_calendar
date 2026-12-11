import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { NewProjectForm } from "@/app/dashboard/overlays/new-project-form";

const intentions = [{ id: "health", name: "Health", colorHex: null }];

describe("NewProjectForm", () => {
  it("only lets you start the project once it has a name, an end goal and an intention", () => {
    render(<NewProjectForm intentions={intentions} onCreate={vi.fn()} />);
    const start = screen.getByRole("button", { name: "Start project" });

    fireEvent.change(screen.getByRole("textbox", { name: "Project name" }), { target: { value: "Garden" } });
    fireEvent.change(screen.getByRole("textbox", { name: "End goal" }), { target: { value: "Grow tomatoes" } });
    expect(start).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: "Health" }));
    expect(start).toBeEnabled();
  });

  it("starts the project with what was typed, trimmed, and the due date if any", () => {
    const onCreate = vi.fn();
    render(<NewProjectForm intentions={intentions} onCreate={onCreate} />);

    fireEvent.change(screen.getByRole("textbox", { name: "Project name" }), { target: { value: " Garden " } });
    fireEvent.change(screen.getByRole("textbox", { name: "End goal" }), { target: { value: "Grow tomatoes" } });
    fireEvent.click(screen.getByRole("button", { name: "Health" }));
    fireEvent.change(screen.getByLabelText("Due (optional)"), { target: { value: "2026-12-24" } });
    fireEvent.click(screen.getByRole("button", { name: "Start project" }));

    expect(onCreate).toHaveBeenCalledWith({
      title: "Garden",
      endGoal: "Grow tomatoes",
      intentionIds: ["health"],
      dueDate: "2026-12-24",
    });
  });

  it("points to Intentions when there are none to pick yet", () => {
    render(<NewProjectForm intentions={[]} onCreate={vi.fn()} />);

    expect(screen.getByRole("link", { name: "Add an intention" })).toHaveAttribute(
      "href",
      "/dashboard/intentions",
    );
  });
});
