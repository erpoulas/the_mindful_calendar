import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { BrowserLink } from "@/app/dashboard/browser-link";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("BrowserLink", () => {
  it("changes the address in the browser, with no trip to the server", () => {
    const pushState = vi.spyOn(window.history, "pushState");
    render(<BrowserLink href="/dashboard/quick-lists?id=l2">Packing</BrowserLink>);

    const clicked = fireEvent.click(screen.getByRole("link", { name: "Packing" }));

    expect(clicked).toBe(false); // the browser's own navigation was stopped
    expect(pushState).toHaveBeenCalledWith(null, "", "/dashboard/quick-lists?id=l2");
  });

  it("still opens in a new tab with Ctrl or Cmd held", () => {
    const pushState = vi.spyOn(window.history, "pushState");
    render(<BrowserLink href="/dashboard/quick-lists?id=l2">Packing</BrowserLink>);

    fireEvent.click(screen.getByRole("link", { name: "Packing" }), { ctrlKey: true });

    expect(pushState).not.toHaveBeenCalled();
  });
});
