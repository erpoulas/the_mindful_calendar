import { queryOptions } from "@tanstack/react-query";
import { api } from "./api-client";
import type { storedIntentions } from "./stored-reads";

export type StoredIntention = Awaited<ReturnType<typeof storedIntentions>>[number];

/** The user's intentions, kept in the browser's store for tags and pickers. */
export const intentionsQuery = queryOptions({
  queryKey: ["intentions"],
  queryFn: () => api.get<StoredIntention[]>("/api/intentions"),
});
