import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { DopamineMenuView } from "@/app/dashboard/overlays/dopamine-menu";
import { api } from "@/lib/api-client";
import type { DopamineMenu } from "@/lib/dopamine-menu-board";
import { dopamineMenuQuery } from "@/lib/dopamine-menu-store";
import { intentionsQuery, type StoredIntention } from "@/lib/intentions-store";
import { makeQueryClient } from "@/lib/query-client";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/app/actions/post-its", () => ({ createPostItAction: vi.fn() }));
vi.mock("@/app/actions/schedule-now", () => ({ scheduleDopamineItemNowAction: vi.fn() }));
vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-client")>()),
  api: { get: vi.fn(() => new Promise(() => {})), post: vi.fn(() => new Promise(() => {})), patch: vi.fn(), delete: vi.fn() },
}));

const MENU: DopamineMenu = {
  items: [
    { id: "a", text: "Take a walk", intentionId: "i1", course: "APPETIZER" },
    { id: "b", text: "Bake bread", intentionId: null, course: "ENTREE" },
  ],
  pickId: "b",
};
const INTENTIONS = [{ id: "i1", name: "Health", color: "sage" }] as StoredIntention[];

function renderFromStore(seed = true) {
  const queryClient = makeQueryClient();
  if (seed) {
    queryClient.setQueryData(dopamineMenuQuery.queryKey, MENU);
    queryClient.setQueryData(intentionsQuery.queryKey, INTENTIONS);
  }
  return render(
    <QueryClientProvider client={queryClient}>
      <DopamineMenuView />
    </QueryClientProvider>,
  );
}

describe("DopamineMenuView", () => {
  it("draws the pick, the menu and intentions straight from the store", () => {
    renderFromStore();

    expect(screen.getByRole("heading", { name: "Need a lift? Try this:" }).nextSibling).toHaveTextContent("Bake bread");
    expect(screen.getByTitle("Counts toward Health")).toBeInTheDocument();
  });

  it("shows a new item on its course at once, while it saves", async () => {
    renderFromStore();

    const blankLine = screen.getByRole("textbox", { name: "Add a dessert" });
    fireEvent.change(blankLine, { target: { value: "Dance" } });
    fireEvent.submit(blankLine.closest("form")!);

    expect(await within(screen.getByRole("region", { name: "Desserts" })).findByText("Dance")).toBeInTheDocument();
    await waitFor(() => expect(api.post).toHaveBeenCalled());
  });

  it("waits for the store before drawing", () => {
    renderFromStore(false);

    expect(screen.queryByText("Dopamine Menu")).not.toBeInTheDocument();
  });
});
