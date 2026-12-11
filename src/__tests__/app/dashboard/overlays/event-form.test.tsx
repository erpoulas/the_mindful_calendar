import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { EventForm } from "@/app/dashboard/overlays/event-form";
import { useSaveEventForm } from "@/app/dashboard/use-event-saves";

const { save, close } = vi.hoisted(() => ({ save: vi.fn(), close: vi.fn() }));
vi.mock("@/app/dashboard/use-event-saves", () => ({ useSaveEventForm: vi.fn(() => save) }));
vi.mock("@/app/dashboard/panel-sheet", () => ({ useClosePanel: () => close }));

const INTENTIONS = [
  { id: "i1", name: "Health", color: "sage", createdAt: new Date("2026-01-01T00:00:00Z") },
  { id: "i2", name: "Family", color: null, createdAt: new Date("2026-01-02T00:00:00Z") },
];

function renderForm(saveAs: Parameters<typeof EventForm>[0]["saveAs"] = { kind: "new" }) {
  render(
    <EventForm
      saveAs={saveAs}
      heading="New event"
      submitLabel="Add event"
      projects={[]}
      intentions={INTENTIONS}
      mainTimeZone="America/Denver"
      suggestPlaces={false}
    />,
  );
}

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

afterEach(() => {
  vi.clearAllMocks();
});

describe("EventForm intentions", () => {
  it("shows each intention's color dot next to its name, and none when it has no color", () => {
    renderForm();

    expect(screen.getByLabelText(/Health/)).toBeInTheDocument();
    expect(screen.getByTitle("Sage")).toBeInTheDocument();
    expect(screen.getAllByTitle(/./).filter((el) => el.tagName === "SPAN")).toHaveLength(1);
  });
});

describe("EventForm saving", () => {
  it("saves in the background and closes at once", () => {
    renderForm({ kind: "new", postItId: "p1" });
    fill("Title", "Dentist");
    fill("Start", "2026-12-10T15:00");
    fireEvent.click(screen.getByLabelText(/Health/));

    fireEvent.click(screen.getByRole("button", { name: "Add event" }));

    expect(useSaveEventForm).toHaveBeenCalledWith(
      { kind: "new", postItId: "p1" },
      { mainTimeZone: "America/Denver", intentions: INTENTIONS },
    );
    expect(save).toHaveBeenCalledWith({
      title: "Dentist",
      startAt: "2026-12-10T15:00:00Z",
      isAllDay: false,
      intentionIds: ["i1"],
      timeZone: "America/Denver",
    });
    expect(close).toHaveBeenCalled();
  });

  it("points out a problem and stays open, without saving", () => {
    renderForm();
    fill("Title", "Dentist");
    fill("Start", "2026-12-10T15:00");
    fill("End (optional)", "2026-12-10T14:00");

    fireEvent.click(screen.getByRole("button", { name: "Add event" }));

    expect(screen.getByText("End time must be after start time")).toBeInTheDocument();
    expect(save).not.toHaveBeenCalled();
    expect(close).not.toHaveBeenCalled();
  });
});
