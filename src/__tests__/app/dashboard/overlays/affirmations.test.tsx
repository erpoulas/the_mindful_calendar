import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { AffirmationsView } from "@/app/dashboard/overlays/affirmations";
import { TodayAffirmationText } from "@/app/dashboard/today-affirmation-text";
import type { AffirmationsBoard } from "@/lib/affirmations-board";
import { affirmationsQuery } from "@/lib/affirmations-store";
import { makeQueryClient } from "@/lib/query-client";

vi.mock("@/app/dashboard/overlays/use-affirmation-saves", () => ({
  useAffirmationListSaves: () => ({ add: vi.fn(), rename: vi.fn(), remove: vi.fn() }),
  useTodayAffirmationSaves: () => ({ choose: vi.fn() }),
}));
vi.mock("@/lib/api-client", () => ({ api: { get: vi.fn(() => new Promise(() => {})) } }));

const BOARD: AffirmationsBoard = {
  items: [
    { id: "a1", text: "I can" },
    { id: "a2", text: "I am enough" },
  ],
  chosen: { text: "I rest", keepUntil: null },
  timeZone: "UTC",
  userId: "user-1",
};

function renderFromStore(ui: React.ReactNode, board?: AffirmationsBoard) {
  const queryClient = makeQueryClient();
  if (board) queryClient.setQueryData(affirmationsQuery.queryKey, board);
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
}

describe("AffirmationsView", () => {
  it("draws today's affirmation and the list straight from the store", () => {
    renderFromStore(<AffirmationsView />, BOARD);

    expect(screen.getByRole("button", { name: "Edit today's affirmation" })).toHaveTextContent("I rest");
    expect(screen.getByRole("switch", { name: "Pin" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByText("I am enough")).toBeInTheDocument();
  });
});

describe("TodayAffirmationText", () => {
  it("shows the pinned one, else the day's pick", () => {
    const { unmount } = renderFromStore(<TodayAffirmationText />, BOARD);
    expect(screen.getByText("I rest")).toBeInTheDocument();
    unmount();

    renderFromStore(<TodayAffirmationText />, { ...BOARD, items: [BOARD.items[0]], chosen: null });
    expect(screen.getByText("I can")).toBeInTheDocument();
  });

  it("invites writing one when the list is empty, but stays blank while loading", () => {
    const { container, unmount } = renderFromStore(<TodayAffirmationText />);
    expect(container).toHaveTextContent("");
    unmount();

    renderFromStore(<TodayAffirmationText />, { ...BOARD, items: [], chosen: null });
    expect(screen.getByText("Write one for today")).toBeInTheDocument();
  });
});
