import { describe, expect, it } from "vitest";
import { dueDateFromInput, dueDateInputValue, formatDueDate, sortByDueSoonest } from "@/lib/project-due-date";

describe("project due dates", () => {
  it("shows the stored day itself, whatever the viewer's time zone", () => {
    // Saved from <input type="date"> as midnight UTC: in New York that
    // moment is still Oct 11, but the project is due on the 12th.
    expect(formatDueDate(new Date("2026-10-12T00:00:00Z"))).toBe("Mon, Oct 12, 2026");
  });

  it("round-trips through a date box's value", () => {
    const date = dueDateFromInput("2026-10-12");
    expect(date).toEqual(new Date("2026-10-12T00:00:00Z"));
    expect(dueDateInputValue(date!)).toBe("2026-10-12");
  });

  it("treats an empty or broken box as no due date", () => {
    expect(dueDateFromInput("")).toBeNull();
    expect(dueDateFromInput("  ")).toBeNull();
    expect(dueDateFromInput("not a date")).toBeNull();
  });
});

describe("sortByDueSoonest", () => {
  it("puts the nearest due date first, then ones with no date, oldest first", () => {
    const at = (day: number) => new Date(`2026-12-${String(day).padStart(2, "0")}T00:00:00Z`);
    const projects = [
      { id: "none-new", dueDate: null, createdAt: at(5) },
      { id: "late", dueDate: at(30), createdAt: at(1) },
      { id: "none-old", dueDate: null, createdAt: at(2) },
      { id: "soon", dueDate: at(12), createdAt: at(3) },
    ];

    expect(sortByDueSoonest(projects).map((p) => p.id)).toEqual(["soon", "late", "none-old", "none-new"]);
  });
});
