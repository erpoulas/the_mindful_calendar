import { z } from "zod";
import { apiRoute } from "@/lib/api-route";
import { db } from "@/lib/db";
import { JournalScheduleSchema } from "@/lib/journal-schemas";
import { setJournalSchedule } from "@/lib/journal-schedules";

/** The journal's repeating writing time; no days turns it off. */
export const PUT = apiRoute({
  input: JournalScheduleSchema.and(z.object({ journalId: z.string().min(1) })),
  forgets: ["journals"],
  handle: async ({ userId, input }) => {
    await setJournalSchedule(db, { userId, ...input });
    return null;
  },
});
