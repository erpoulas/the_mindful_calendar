import type { getJournalDetail } from "./journals";

type JournalWithPages = NonNullable<Awaited<ReturnType<typeof getJournalDetail>>>;

/** A journal as the Journals popup keeps it in the browser's store: its pages newest first. */
export type JournalDetail = {
  id: string;
  name: string;
  prompts: { id: string; text: string }[];
  entries: JournalDetailEntry[];
  /** Its repeating writing time; null when it has none. */
  schedule: { weekdays: number[]; startMinutes: number; durationMinutes: number } | null;
};
export type JournalDetailEntry = { id: string; content: string | null; promptText: string | null; createdAt: Date };

/** Just what the popup shows, so nothing else is sent to the browser. */
export function toJournalDetail(journal: JournalWithPages): JournalDetail {
  return {
    id: journal.id,
    name: journal.name,
    prompts: journal.prompts.map(({ id, text }) => ({ id, text })),
    entries: journal.entries.map(({ id, content, promptText, createdAt }) => ({ id, content, promptText, createdAt })),
    schedule: journal.schedule && {
      weekdays: journal.schedule.weekdays,
      startMinutes: journal.schedule.startMinutes,
      durationMinutes: journal.schedule.durationMinutes,
    },
  };
}
