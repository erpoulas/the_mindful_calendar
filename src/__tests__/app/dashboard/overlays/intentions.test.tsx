import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { IntentionsView } from "@/app/dashboard/overlays/intentions";
import { intentionsQuery, intentionWeeksQuery, type StoredIntention } from "@/lib/intentions-store";
import { makeQueryClient } from "@/lib/query-client";

const { address, saves, close } = vi.hoisted(() => ({
  address: { search: new URLSearchParams() },
  saves: { add: vi.fn(), edit: vi.fn(), recolor: vi.fn(), remove: vi.fn() },
  close: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useSearchParams: () => address.search }));
vi.mock("@/app/dashboard/overlays/use-intention-saves", () => ({ useIntentionSaves: () => saves }));
vi.mock("@/app/dashboard/panel-sheet", () => ({ useClosePanel: () => close }));
vi.mock("@/lib/api-client", () => ({ api: { get: vi.fn(() => new Promise(() => {})) } }));

const INTENTIONS: StoredIntention[] = [
  { id: "i1", name: "Health", color: "sage", isSystem: false, createdAt: new Date("2026-11-01T00:00:00Z") },
  { id: "i2", name: "Family", color: null, isSystem: false, createdAt: new Date("2026-11-02T00:00:00Z") },
  { id: "j", name: "Journal", color: null, isSystem: true, createdAt: new Date("2026-11-03T00:00:00Z") },
];

function renderPopup(search = "", weeks?: number[]) {
  address.search = new URLSearchParams(search);
  const queryClient = makeQueryClient();
  queryClient.setQueryData(intentionsQuery.queryKey, INTENTIONS);
  if (weeks) queryClient.setQueryData(intentionWeeksQuery("i1").queryKey, weeks);
  return render(
    <QueryClientProvider client={queryClient}>
      <IntentionsView />
    </QueryClientProvider>,
  );
}

afterEach(() => {
  vi.clearAllMocks();
});

describe("IntentionsView", () => {
  it("lists every intention from the store and adds a new one", () => {
    renderPopup();

    expect(screen.getByRole("link", { name: "Family" })).toHaveAttribute("href", "/dashboard/intentions?view=detail&id=i2");
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: " Rest " } });
    fireEvent.click(screen.getByRole("button", { name: "Add intention" }));

    expect(saves.add).toHaveBeenCalledWith({ name: "Rest", color: null });
  });

  it("shows an intention's own screen with its neighbours and its last 8 weeks", () => {
    renderPopup("view=detail&id=i1", [0, 1, 2, 0, 0, 0, 3, 1]);

    expect(screen.getByRole("heading", { name: "Health" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Family/ })).toHaveAttribute("href", "/dashboard/intentions?view=detail&id=i2");
    expect(screen.getAllByTitle(/events?$/)).toHaveLength(8);
  });

  it("saves an edit and closes", () => {
    renderPopup("view=edit&id=i1");

    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Body" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(saves.edit).toHaveBeenCalledWith("i1", { name: "Body", color: "sage" });
    expect(close).toHaveBeenCalled();
  });

  it("offers no edit form for the built-in Journal intention", () => {
    const { container } = renderPopup("view=edit&id=j");

    expect(container).toBeEmptyDOMElement();
  });
});
