import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { DeleteEventButton } from "@/app/dashboard/overlays/delete-event-button";

const { mutate, close } = vi.hoisted(() => ({ mutate: vi.fn(), close: vi.fn() }));
vi.mock("@/app/dashboard/use-event-saves", () => ({ useDeleteEvent: () => ({ mutate }) }));
vi.mock("@/app/dashboard/panel-sheet", () => ({ useClosePanel: () => close }));

afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe("DeleteEventButton", () => {
  it("asks first, then deletes in the background and closes at once", () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<DeleteEventButton eventId="gym" />);

    fireEvent.click(screen.getByRole("button", { name: "Delete event" }));

    expect(mutate).toHaveBeenCalledWith({ eventId: "gym" });
    expect(close).toHaveBeenCalled();
  });

  it("does nothing if you change your mind", () => {
    vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<DeleteEventButton eventId="gym" />);

    fireEvent.click(screen.getByRole("button", { name: "Delete event" }));

    expect(mutate).not.toHaveBeenCalled();
    expect(close).not.toHaveBeenCalled();
  });
});
