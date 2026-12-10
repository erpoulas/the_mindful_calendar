import { QueryClient } from "@tanstack/react-query";
import { ApiRequestError } from "./api-client";

const MAX_TRIES_AFTER_THE_FIRST = 3;

/** Retry dropped connections and server failures, never requests the server turned down. */
export function shouldRetry(failureCount: number, error: unknown) {
  if (error instanceof ApiRequestError && !error.isWorthRetrying) return false;
  return failureCount < MAX_TRIES_AFTER_THE_FIRST;
}

/**
 * The browser's data store (TanStack Query). One per browser tab, made by
 * QueryProvider; on the server, one per request so users never share data.
 */
export function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      // Loaded data counts as fresh for a minute; after that it is shown at
      // once and quietly reloaded, as it also is when the tab comes back.
      queries: { staleTime: 60_000, retry: shouldRetry },
      mutations: { retry: shouldRetry },
    },
  });
}
