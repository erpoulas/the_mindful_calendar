import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { AffirmationOfTheDay, affirmationTextSize } from "@/app/dashboard/overlays/affirmation-of-the-day";

const { choose } = vi.hoisted(() => ({ choose: vi.fn() }));
vi.mock("@/app/dashboard/overlays/use-affirmation-saves", () => ({
  useTodayAffirmationSaves: () => ({ choose }),
}));

afterEach(() => {
  vi.clearAllMocks();
});

const LIST = [
  { id: "a", text: "I am enough" },
  { id: "b", text: "I can rest" },
];

describe("AffirmationOfTheDay", () => {
  it("opens an editor with the current text when clicked", () => {
    render(<AffirmationOfTheDay text="I am enough" pinned={false} list={LIST} />);

    fireEvent.click(screen.getByRole("button", { name: "Edit today's affirmation" }));

    expect(screen.getByRole("textbox", { name: "Today's affirmation" })).toHaveProperty(
      "value",
      "I am enough",
    );
  });

  it("saves the edited text as today's, and closes the editor at once", () => {
    render(<AffirmationOfTheDay text="I am enough" pinned={false} list={LIST} />);
    fireEvent.click(screen.getByRole("button", { name: "Edit today's affirmation" }));

    fireEvent.change(screen.getByRole("textbox", { name: "Today's affirmation" }), {
      target: { value: "I can rest" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(choose).toHaveBeenCalledWith("I can rest", false);
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("keeps an edited one pinned when it was pinned", () => {
    render(<AffirmationOfTheDay text="I am enough" pinned list={LIST} />);
    fireEvent.click(screen.getByRole("button", { name: "Edit today's affirmation" }));

    fireEvent.change(screen.getByRole("textbox", { name: "Today's affirmation" }), {
      target: { value: "I can rest" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(choose).toHaveBeenCalledWith("I can rest", true);
  });

  it("Escape closes the editor without saving", () => {
    render(<AffirmationOfTheDay text="I am enough" pinned={false} list={LIST} />);
    fireEvent.click(screen.getByRole("button", { name: "Edit today's affirmation" }));

    fireEvent.keyDown(screen.getByRole("textbox"), { key: "Escape" });

    expect(screen.queryByRole("textbox")).toBeNull();
    expect(choose).not.toHaveBeenCalled();
  });

  it("has a Pin switch that shows whether it's pinned", () => {
    const { rerender } = render(<AffirmationOfTheDay text="I am enough" pinned={false} list={LIST} />);
    expect(screen.getByRole("switch", { name: "Pin" })).toHaveAttribute("aria-checked", "false");

    rerender(<AffirmationOfTheDay text="I am enough" pinned list={LIST} />);
    expect(screen.getByRole("switch", { name: "Pin" })).toHaveAttribute("aria-checked", "true");
  });

  it("pins the one showing, and unpins it", () => {
    const { rerender } = render(<AffirmationOfTheDay text="I am enough" pinned={false} list={LIST} />);
    fireEvent.click(screen.getByRole("switch", { name: "Pin" }));
    expect(choose).toHaveBeenLastCalledWith("I am enough", true);

    rerender(<AffirmationOfTheDay text="I am enough" pinned list={LIST} />);
    fireEvent.click(screen.getByRole("switch", { name: "Pin" }));
    expect(choose).toHaveBeenLastCalledWith("I am enough", false);
  });

  it("has nothing to pin before there's an affirmation", () => {
    render(<AffirmationOfTheDay text={null} pinned={false} list={[]} />);

    expect(screen.queryByRole("switch", { name: "Pin" })).toBeNull();
  });

  it("shuffles to a different one from the list, saved as today's", () => {
    render(<AffirmationOfTheDay text="I am enough" pinned={false} list={LIST} />);

    fireEvent.click(screen.getByRole("button", { name: "Show a different one" }));

    expect(choose).toHaveBeenCalledWith("I can rest", false);
  });

  it("doesn't shuffle away a pinned one", () => {
    render(<AffirmationOfTheDay text="I am enough" pinned list={LIST} />);

    expect(screen.queryByRole("button", { name: "Show a different one" })).toBeNull();
  });

  it("has nothing to shuffle to with a one-item list", () => {
    render(<AffirmationOfTheDay text="I am enough" pinned={false} list={[LIST[0]]} />);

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
