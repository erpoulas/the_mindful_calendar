import { describe, expect, it } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { JournalPastPages } from "@/app/dashboard/overlays/journal-past-pages";

const PAGES = [
  { id: "p3", date: "Friday, November 27", content: null, promptText: null },
  { id: "p2", date: "Wednesday, November 25", content: "Baked bread with Mum.\nThen a nap.", promptText: null },
  { id: "p1", date: "Monday, November 23", content: "*What went well?*\nA walk by the river.", promptText: null },
];

const search = () => screen.getByRole("searchbox", { name: "Search pages" });

describe("JournalPastPages", () => {
  it("lists every page newest first, with its date and first line", () => {
    render(<JournalPastPages journalId="j1" pages={PAGES} />);
    const rows = within(screen.getByRole("list", { name: "Past pages" })).getAllByRole("link");

    expect(rows.map((row) => row.textContent)).toEqual([
      "Friday, November 27Blank page",
      "Wednesday, November 25Baked bread with Mum.",
      "Monday, November 23A walk by the river.",
    ]);
  });

  it("opens the journal turned to the page you tap", () => {
    render(<JournalPastPages journalId="j1" pages={PAGES} />);

    expect(screen.getByRole("link", { name: /Monday, November 23/ })).toHaveAttribute(
      "href",
      "/dashboard/journals?id=j1&page=p1",
    );
  });

  it("searches the pages from the top", () => {
    render(<JournalPastPages journalId="j1" pages={PAGES} />);

    fireEvent.change(search(), { target: { value: "river" } });
    const results = within(screen.getByRole("list", { name: "Search results" })).getAllByRole("link");

    expect(results).toHaveLength(1);
    expect(results[0]).toHaveAttribute("href", "/dashboard/journals?id=j1&page=p1");
  });

  it("says so when no page matches", () => {
    render(<JournalPastPages journalId="j1" pages={PAGES} />);

    fireEvent.change(search(), { target: { value: "dragons" } });
    expect(screen.getByText(/No pages mention “dragons”/)).toBeInTheDocument();
  });
});
