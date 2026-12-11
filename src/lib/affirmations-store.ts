import { queryOptions, type QueryClient } from "@tanstack/react-query";
import type { KeepAffirmationFor } from "./affirmation-schemas";
import { dailyAffirmationPick, keepAffirmationUntil, pinnedAffirmationLabel } from "./affirmations";
import type { AffirmationsBoard } from "./affirmations-board";
import { api } from "./api-client";
import { StoreArea } from "./store-area";

/** The Affirmations popup and sidebar card's data, kept in the browser's store. */
export const affirmationsQuery = queryOptions({
  queryKey: ["affirmations"],
  queryFn: () => api.get<AffirmationsBoard>("/api/affirmations"),
});

/**
 * What the big "Today" line shows: the pinned one and how long it lasts,
 * else the day's pick, worked out here the same way as on the server, so
 * adding or deleting one changes it at once.
 */
export function todayAffirmation({ items, pinned, timeZone, userId }: AffirmationsBoard) {
  if (pinned) return { text: pinned.text, pinnedLabel: pinnedAffirmationLabel(pinned.keepUntil, timeZone) };
  return { text: dailyAffirmationPick(items, userId, timeZone)?.text ?? null, pinnedLabel: null };
}

/** The affirmations in the browser's store; each save shows its change here at once. */
export class AffirmationsStore extends StoreArea {
  constructor(queryClient: QueryClient) {
    super(queryClient, "affirmations");
  }

  find(id: string) {
    return this.board()?.items.find((item) => item.id === id);
  }

  add(item: { id: string; text: string }) {
    this.change((board) => ({ ...board, items: [...board.items, item] }));
  }

  rename(id: string, text: string) {
    this.change((board) => ({ ...board, items: board.items.map((item) => (item.id === id ? { ...item, text } : item)) }));
  }

  remove(id: string) {
    this.change((board) => ({ ...board, items: board.items.filter((item) => item.id !== id) }));
  }

  pin(text: string, keepFor: KeepAffirmationFor) {
    this.change((board) => ({ ...board, pinned: { text, keepUntil: keepAffirmationUntil(keepFor, board.timeZone) } }));
  }

  unpin() {
    this.change((board) => ({ ...board, pinned: null }));
  }

  private board() {
    return this.queryClient.getQueryData(affirmationsQuery.queryKey);
  }

  private change(update: (board: AffirmationsBoard) => AffirmationsBoard) {
    this.queryClient.setQueryData(affirmationsQuery.queryKey, (board) => board && update(board));
  }
}
