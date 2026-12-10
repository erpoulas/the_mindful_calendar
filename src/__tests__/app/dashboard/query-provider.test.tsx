import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { QueryProvider } from "@/app/dashboard/query-provider";
import { shouldRetry } from "@/lib/query-client";

const seen: QueryClient[] = [];
function Reader({ name }: { name: string }) {
  seen.push(useQueryClient());
  return <p>{name}</p>;
}

describe("QueryProvider", () => {
  it("gives everything inside it one shared store, set up with the app's rules, and keeps it across redraws", () => {
    seen.length = 0;
    const { rerender } = render(
      <QueryProvider>
        <Reader name="calendar" />
        <Reader name="popup" />
      </QueryProvider>,
    );
    rerender(
      <QueryProvider>
        <Reader name="calendar" />
        <Reader name="popup" />
      </QueryProvider>,
    );

    expect(screen.getByText("popup")).toBeInTheDocument();
    expect(new Set(seen).size).toBe(1);
    expect(seen[0].getDefaultOptions().queries?.retry).toBe(shouldRetry);
  });
});
