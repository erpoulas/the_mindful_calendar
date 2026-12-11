import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { QuickListsPopup } from "@/app/dashboard/overlays/quick-lists";
import { makeQueryClient } from "@/lib/query-client";
import { quickListsQuery, type StoredQuickList } from "@/lib/quick-lists-store";

const { address, saves, close } = vi.hoisted(() => ({
  address: { search: new URLSearchParams() },
  saves: {
    createList: vi.fn(() => "new-list"),
    renameList: vi.fn(),
    deleteList: vi.fn(),
    markOpened: vi.fn(),
    addItem: vi.fn(),
    setText: vi.fn(),
    setDone: vi.fn(),
    deleteItem: vi.fn(),
    moveToPostIts: vi.fn(),
  },
  close: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useSearchParams: () => address.search }));
vi.mock("@/app/dashboard/overlays/use-quick-list-saves", () => ({ useQuickListSaves: () => saves }));
vi.mock("@/app/dashboard/panel-sheet", () => ({ useClosePanel: () => close }));
vi.mock("@/app/actions/schedule-now", () => ({ scheduleQuickListItemNowAction: vi.fn() }));
vi.mock("@/lib/api-client", () => ({ api: { get: vi.fn(() => new Promise(() => {})) } }));

const day = (n: number) => new Date(`2026-12-0${n}T00:00:00Z`);
const LISTS: StoredQuickList[] = [
  { id: "l2", name: "Packing", isPostIts: false, createdAt: day(2), lastOpenedAt: day(9), items: [{ id: "i3", text: "Socks", done: false }] },
  {
    id: "l1",
    name: "Groceries",
    isPostIts: false,
    createdAt: day(1),
    lastOpenedAt: day(8),
    items: [
      { id: "i1", text: "Milk", done: false },
      { id: "i2", text: "Eggs", done: true },
    ],
  },
];

function renderPopup(search = "") {
  address.search = new URLSearchParams(search);
  const queryClient = makeQueryClient();
  queryClient.setQueryData(quickListsQuery.queryKey, LISTS);
  return render(
    <QueryClientProvider client={queryClient}>
      <QuickListsPopup />
    </QueryClientProvider>,
  );
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe("QuickListsPopup", () => {
  it("opens on the most recently opened list, straight from the store", () => {
    renderPopup();

    expect(screen.getByRole("button", { name: "Packing" })).toBeInTheDocument();
    expect(screen.getByText("Socks")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Groceries" })).toHaveAttribute("href", "/dashboard/quick-lists?id=l1");
    expect(saves.markOpened).not.toHaveBeenCalled();
  });

  it("shows the list in the address, and remembers it was opened", () => {
    renderPopup("id=l1");

    expect(screen.getByText("Milk")).toBeInTheDocument();
    expect(saves.markOpened).toHaveBeenCalledWith("l1");
  });

  it("ticks, adds and moves items through the store", () => {
    renderPopup("id=l1");

    fireEvent.click(screen.getAllByRole("button", { name: "Mark done" })[0]);
    fireEvent.change(screen.getByRole("textbox", { name: "New item" }), { target: { value: " Bread " } });
    fireEvent.submit(screen.getByRole("textbox", { name: "New item" }).closest("form")!);

    expect(saves.setDone).toHaveBeenCalledWith("i1", true);
    expect(saves.addItem).toHaveBeenCalledWith("l1", "Bread");
  });

  it("makes a new list and opens it at once", () => {
    const pushState = vi.spyOn(window.history, "pushState");
    renderPopup();

    fireEvent.click(screen.getByRole("button", { name: "New list" }));
    fireEvent.change(screen.getByRole("textbox", { name: "New list name" }), { target: { value: "Ideas" } });
    fireEvent.submit(screen.getByRole("textbox", { name: "New list name" }).closest("form")!);

    expect(saves.createList).toHaveBeenCalledWith("Ideas");
    return vi.waitFor(() => expect(pushState).toHaveBeenCalledWith(null, "", "/dashboard/quick-lists?id=new-list"));
  });

  it("deletes a list after asking, and closes the popup", () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    renderPopup("id=l1");

    fireEvent.click(screen.getByRole("button", { name: "Delete list" }));

    expect(saves.deleteList).toHaveBeenCalledWith("l1");
    expect(close).toHaveBeenCalled();
  });

  it("shows every list with its first items on the More page", () => {
    renderPopup("view=all");

    expect(screen.getByText("All lists")).toBeInTheDocument();
    expect(screen.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
      "/dashboard/quick-lists?id=l2",
      "/dashboard/quick-lists?id=l1",
    ]);
  });
});
