import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { NameTabs } from "@/app/dashboard/overlays/name-tabs";

const LISTS = [
  { id: "q1", name: "Groceries" },
  { id: "q2", name: "Packing" },
];

function renderTabs(moreHref?: string, browserLinks = false) {
  render(
    <NameTabs
      label="Lists"
      noun="list"
      items={LISTS}
      activeId="q2"
      hrefFor={(id) => `/dashboard/quick-lists?id=${id}`}
      createAction={async () => {}}
      moreHref={moreHref}
      browserLinks={browserLinks}
    />,
  );
}

describe("NameTabs", () => {
  it("can switch tabs in the browser alone, when everything is in its store", () => {
    const pushState = vi.spyOn(window.history, "pushState");
    renderTabs("/dashboard/quick-lists?view=all", true);

    fireEvent.click(screen.getByRole("link", { name: "Groceries" }));
    fireEvent.click(screen.getByRole("link", { name: "More" }));

    expect(pushState.mock.calls.map(([, , url]) => url)).toEqual([
      "/dashboard/quick-lists?id=q1",
      "/dashboard/quick-lists?view=all",
    ]);
    pushState.mockRestore();
  });

  it("gives each thing a tab, marking the open one, then the + to make another", () => {
    renderTabs();

    expect(screen.getByRole("link", { name: "Groceries" })).toHaveAttribute("href", "/dashboard/quick-lists?id=q1");
    expect(screen.getByRole("link", { name: "Packing" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("button", { name: "New list" })).toBeInTheDocument();
  });

  it("adds a More tab, just before the +, when some don't fit", () => {
    renderTabs("/dashboard/quick-lists?view=all");

    const more = screen.getByRole("link", { name: "More" });
    expect(more).toHaveAttribute("href", "/dashboard/quick-lists?view=all");
    // Adding stays one tap away, as the last tab.
    const tabs = screen.getByRole("navigation", { name: "Lists" }).children;
    expect(tabs[tabs.length - 2]).toBe(more);
  });

  it("has no More tab otherwise", () => {
    renderTabs();

    expect(screen.queryByRole("link", { name: "More" })).not.toBeInTheDocument();
  });
});
