import { queryOptions, type QueryClient } from "@tanstack/react-query";
import { dailyAffirmationPick, isAffirmationPinned, keepAffirmationUntil } from "./affirmations";
import type { AffirmationsBoard } from "./affirmations-board";
import { api } from "./api-client";
import { StoreArea } from "./store-area";

/** The Affirmations popup and sidebar card's data, kept in the browser's store. */
export const affirmationsQuery = queryOptions({
  queryKey: ["affirmations"],
  queryFn: () => api.get<AffirmationsBoard>("/api/affirmations"),
});

/**
 * What the big "Today" line shows: the chosen one and whether it's pinned,
 * else the day's pick, worked out here the same way as on the server, so
 * adding or deleting one changes it at once.
 */
export function todayAffirmation({ items, chosen, timeZone, userId }: AffirmationsBoard) {
  if (chosen) return { text: chosen.text, pinned: isAffirmationPinned(chosen.keepUntil, timeZone) };
  return { text: dailyAffirmationPick(items, userId, timeZone)?.text ?? null, pinned: false };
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

  /** Shows this one today, or every day while pinned. */
  choose(text: string, pinned: boolean) {
    this.change((board) => ({ ...board, chosen: { text, keepUntil: keepAffirmationUntil(pinned, board.timeZone) } }));
  }

  private board() {
    return this.queryClient.getQueryData(affirmationsQuery.queryKey);
  }

  private change(update: (board: AffirmationsBoard) => AffirmationsBoard) {
    this.queryClient.setQueryData(affirmationsQuery.queryKey, (board) => board && update(board));
  }
}
