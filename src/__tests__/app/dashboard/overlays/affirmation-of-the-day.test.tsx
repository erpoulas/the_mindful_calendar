import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

vi.mock("@/app/actions/affirmations", () => ({
  setTodayAffirmationAction: vi.fn(async () => {}),
  clearTodayAffirmationAction: vi.fn(async () => {}),
}));

import { setTodayAffirmationAction } from "@/app/actions/affirmations";
import { AffirmationOfTheDay } from "@/app/dashboard/overlays/affirmation-of-the-day";

const LIST = [
  { id: "a", text: "I am enough" },
  { id: "b", text: "I can rest" },
];

describe("AffirmationOfTheDay", () => {
  it("opens an editor with the current text when clicked, kept just for today", () => {
    render(<AffirmationOfTheDay text="I am enough" keptUntilLabel={null} list={LIST} />);

    fireEvent.click(screen.getByRole("button", { name: "Edit today's affirmation" }));

    expect(screen.getByRole("textbox", { name: "Today's affirmation" })).toHaveProperty(
      "value",
      "I am enough",
    );
    expect(screen.getByRole("radio", { name: "Just today" })).toHaveProperty("checked", true);
  });

  it("saves the edited text with how long to keep it, then closes the editor", async () => {
    render(<AffirmationOfTheDay text="I am enough" keptUntilLabel={null} list={LIST} />);
    fireEvent.click(screen.getByRole("button", { name: "Edit today's affirmation" }));

    fireEvent.change(screen.getByRole("textbox", { name: "Today's affirmation" }), {
      target: { value: "I can rest" },
    });
    fireEvent.click(screen.getByRole("radio", { name: "For a week" }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(setTodayAffirmationAction).toHaveBeenCalled());
    const formData = vi.mocked(setTodayAffirmationAction).mock.calls[0][0];
    expect(formData.get("text")).toBe("I can rest");
    expect(formData.get("keepFor")).toBe("week");
    await waitFor(() => expect(screen.queryByRole("textbox")).toBeNull());
  });

  it("Escape closes the editor without saving", () => {
    vi.mocked(setTodayAffirmationAction).mockClear();
    render(<AffirmationOfTheDay text="I am enough" keptUntilLabel={null} list={LIST} />);
    fireEvent.click(screen.getByRole("button", { name: "Edit today's affirmation" }));

    fireEvent.keyDown(screen.getByRole("textbox"), { key: "Escape" });

    expect(screen.queryByRole("textbox")).toBeNull();
    expect(setTodayAffirmationAction).not.toHaveBeenCalled();
  });

  it("shows how long a kept affirmation lasts, with a way back to random picks", () => {
    render(<AffirmationOfTheDay text="I am enough" keptUntilLabel="Until Dec 3" list={LIST} />);

    expect(screen.getByText("Until Dec 3")).toBeTruthy();
    expect(screen.getByRole("button", { name: "back to random" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Show a different one" })).toBeNull();
  });

  it("shuffles to a different one from the list on the spot", () => {
    render(<AffirmationOfTheDay text="I am enough" keptUntilLabel={null} list={LIST} />);

    fireEvent.click(screen.getByRole("button", { name: "Show a different one" }));

    expect(screen.getByRole("button", { name: "Edit today's affirmation" }).textContent).toBe("I can rest");
  });

  it("has nothing to shuffle to with a one-item list", () => {
    render(<AffirmationOfTheDay text="I am enough" keptUntilLabel={null} list={[LIST[0]]} />);

    expect(screen.queryByRole("button", { name: "Show a different one" })).toBeNull();
  });
});
