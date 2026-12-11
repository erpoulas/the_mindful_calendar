import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { JournalLog } from "@/app/dashboard/overlays/journal-log";

const PAGES = [
  { id: "p2", date: "Wednesday, November 25", content: "Baked bread with Mum.", promptText: null },
  { id: "p1", date: "Monday, November 23", content: "*What went well?*\nA walk by the river.", promptText: null },
];

function renderLog(openPageId?: string) {
  render(
    <JournalLog
      today={<p>Today&apos;s writing box</p>}
      todayDate="Thursday, November 26"
      pages={PAGES}
      openPageId={openPageId}
      pastPagesHref="/dashboard/journals?view=past&id=j1"
      updateAction={vi.fn(async () => {})}
      deleteAction={vi.fn(async () => {})}
    />,
  );
}

const header = () => screen.getByRole("heading", { level: 3 });
const older = () => screen.getByRole("button", { name: "Older page" });
const newer = () => screen.getByRole("button", { name: "Newer page" });

describe("JournalLog", () => {
  it("opens on today's page, with nothing newer", () => {
    renderLog();

    expect(header()).toHaveTextContent("Today · Thursday, November 26");
    expect(screen.getByText("Today's writing box")).toBeVisible();
    expect(newer()).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Back to today" })).not.toBeInTheDocument();
  });

  it("turns to older pages and back to today", () => {
    renderLog();

    fireEvent.click(older());
    expect(header()).toHaveTextContent("Wednesday, November 25");
    expect(screen.getByDisplayValue("Baked bread with Mum.")).toBeVisible();
    expect(screen.getByText("Today's writing box")).not.toBeVisible();

    fireEvent.click(older());
    expect(header()).toHaveTextContent("Monday, November 23");
    expect(older()).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: "Back to today" }));
    expect(header()).toHaveTextContent("Today · Thursday, November 26");
  });

  it("turns pages with the arrow keys, but not while you type", () => {
    renderLog();

    fireEvent.keyDown(document.body, { key: "ArrowLeft" });
    expect(header()).toHaveTextContent("Wednesday, November 25");

    fireEvent.keyDown(screen.getByDisplayValue("Baked bread with Mum."), { key: "ArrowLeft" });
    expect(header()).toHaveTextContent("Wednesday, November 25");

    fireEvent.keyDown(document.body, { key: "ArrowRight" });
    expect(header()).toHaveTextContent("Today · Thursday, November 26");
  });

  it("opens turned to a page picked in Past pages, and turns on from there", () => {
    renderLog("p2");

    expect(header()).toHaveTextContent("Wednesday, November 25");
    expect(screen.getByDisplayValue("Baked bread with Mum.")).toBeVisible();

    fireEvent.click(older());
    expect(header()).toHaveTextContent("Monday, November 23");
  });

  it("links to the list of past pages, with how many there are", () => {
    renderLog();

    expect(screen.getByRole("link", { name: /Past pages/ })).toHaveAttribute("href", "/dashboard/journals?view=past&id=j1");
    expect(screen.getByRole("link", { name: /Past pages/ })).toHaveTextContent("2");
  });
});

describe("JournalLog's layout", () => {
  it("opens on the writing, with the journal time and then Past pages below it", () => {
    render(
      <JournalLog
        today={<p>Today&apos;s writing box</p>}
        todayDate="Thursday, November 26"
        pages={PAGES}
        pastPagesHref="/dashboard/journals?view=past&id=j1"
        updateAction={vi.fn(async () => {})}
        deleteAction={vi.fn(async () => {})}
        belowPage={<button type="button">Set a journal time</button>}
      />,
    );
    const writing = screen.getByText("Today's writing box");
    const journalTime = screen.getByRole("button", { name: "Set a journal time" });
    const pastPages = screen.getByRole("link", { name: /Past pages/ });

    expect(screen.getByRole("heading", { level: 3 }).compareDocumentPosition(writing)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(writing.compareDocumentPosition(journalTime)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(journalTime.compareDocumentPosition(pastPages)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });
});
