import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { QuickListPreviews } from "@/app/dashboard/overlays/quick-list-previews";

const LISTS = [
  {
    id: "q1",
    name: "Groceries",
    items: [
      { id: "i1", text: "Milk", done: true },
      { id: "i2", text: "Eggs", done: false },
    ],
  },
  { id: "q2", name: "Ideas", items: [] },
];

function renderPreviews() {
  return render(<QuickListPreviews lists={LISTS} createAction={async () => {}} />);
}

describe("QuickListPreviews", () => {
  it("starts with a way to make a new list", () => {
    renderPreviews();

    const rows = screen.getAllByRole("listitem");
    expect(within(rows[0]).getByRole("button", { name: "New list" })).toHaveTextContent("New list");
  });

  it("shows every list in the order given, each opening that list, with its first items", () => {
    renderPreviews();

    const links = screen.getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/dashboard/quick-lists?id=q1",
      "/dashboard/quick-lists?id=q2",
    ]);
    expect(links[0]).toHaveTextContent("Groceries");
    expect(links[0]).toHaveTextContent("Milk");
    expect(links[0]).toHaveTextContent("Eggs");
    // Checked-off items look it.
    expect(within(links[0]).getByText("Milk")).toHaveClass("line-through");
  });

  it("says when a list is empty", () => {
    renderPreviews();

    expect(screen.getAllByRole("link")[1]).toHaveTextContent("No items yet");
  });
});
