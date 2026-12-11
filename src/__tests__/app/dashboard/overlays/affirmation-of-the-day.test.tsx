import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { AffirmationOfTheDay, affirmationTextSize } from "@/app/dashboard/overlays/affirmation-of-the-day";

const { pin, unpin } = vi.hoisted(() => ({ pin: vi.fn(), unpin: vi.fn() }));
vi.mock("@/app/dashboard/overlays/use-affirmation-saves", () => ({
  useTodayAffirmationSaves: () => ({ pin, unpin }),
}));

afterEach(() => {
  vi.clearAllMocks();
});

const LIST = [
  { id: "a", text: "I am enough" },
  { id: "b", text: "I can rest" },
];

describe("AffirmationOfTheDay", () => {
  it("opens an editor with the current text when clicked, kept just for today", () => {
    render(<AffirmationOfTheDay text="I am enough" pinnedLabel={null} list={LIST} />);

    fireEvent.click(screen.getByRole("button", { name: "Edit today's affirmation" }));

    expect(screen.getByRole("textbox", { name: "Today's affirmation" })).toHaveProperty(
      "value",
      "I am enough",
    );
    expect(screen.getByRole("radio", { name: "Just today" })).toHaveProperty("checked", true);
  });

  it("pins the edited text for as long as chosen, and closes the editor at once", () => {
    render(<AffirmationOfTheDay text="I am enough" pinnedLabel={null} list={LIST} />);
    fireEvent.click(screen.getByRole("button", { name: "Edit today's affirmation" }));

    fireEvent.change(screen.getByRole("textbox", { name: "Today's affirmation" }), {
      target: { value: "I can rest" },
    });
    fireEvent.click(screen.getByRole("radio", { name: "For a week" }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(pin).toHaveBeenCalledWith("I can rest", "week");
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("Escape closes the editor without saving", () => {
    render(<AffirmationOfTheDay text="I am enough" pinnedLabel={null} list={LIST} />);
    fireEvent.click(screen.getByRole("button", { name: "Edit today's affirmation" }));

    fireEvent.keyDown(screen.getByRole("textbox"), { key: "Escape" });

    expect(screen.queryByRole("textbox")).toBeNull();
    expect(pin).not.toHaveBeenCalled();
  });

  it("shows how long a pinned affirmation lasts, with a way to unpin it", () => {
    render(<AffirmationOfTheDay text="I am enough" pinnedLabel="Pinned through Dec 3" list={LIST} />);

    expect(screen.getByText("Pinned through Dec 3")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Unpin" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Show a different one" })).toBeNull();
  });

  it("unpins, going back to the daily pick", () => {
    render(<AffirmationOfTheDay text="I am enough" pinnedLabel="Pinned through Dec 3" list={LIST} />);

    fireEvent.click(screen.getByRole("button", { name: "Unpin" }));

    expect(unpin).toHaveBeenCalled();
  });

  it("shuffles to a different one from the list on the spot", () => {
    render(<AffirmationOfTheDay text="I am enough" pinnedLabel={null} list={LIST} />);

    fireEvent.click(screen.getByRole("button", { name: "Show a different one" }));

    expect(screen.getByRole("button", { name: "Edit today's affirmation" }).textContent).toBe("I can rest");
  });

  it("has nothing to shuffle to with a one-item list", () => {
    render(<AffirmationOfTheDay text="I am enough" pinnedLabel={null} list={[LIST[0]]} />);

    expect(screen.queryByRole("button", { name: "Show a different one" })).toBeNull();
  });
});

describe("affirmationTextSize", () => {
  const size = (text: string | null) => affirmationTextSize(text).split(" ")[0];

  it("keeps a short affirmation big", () => {
    expect(size("I am enough")).toBe("text-4xl");
  });

  it("makes longer ones smaller, so today's card doesn't push the list off the card", () => {
    expect(size("I am allowed to take up space today.")).toBe("text-3xl");
    expect(size("I am allowed to rest, to say no, and to take up space.")).toBe("text-2xl");
  });

  it("uses the placeholder's size when there's no affirmation yet", () => {
    expect(size(null)).toBe("text-4xl");
  });

  it("goes a size smaller on short windows", () => {
    expect(affirmationTextSize("I am enough")).toContain("[@media(max-height:760px)]:text-3xl");
  });
});
