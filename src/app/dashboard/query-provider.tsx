"use client";

import { useState } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { makeQueryClient } from "@/lib/query-client";

/** Shares one browser data store (see src/lib/query-client.ts) with the calendar and every popup. */
export function QueryProvider({ children }: { children: React.ReactNode }) {
  // useState so the store is made once and survives every redraw.
  const [queryClient] = useState(makeQueryClient);
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
