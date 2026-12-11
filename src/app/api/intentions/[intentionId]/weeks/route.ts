import { z } from "zod";
import { apiRoute, orNotFound } from "@/lib/api-route";
import { db } from "@/lib/db";
import { getIntentionDetail } from "@/lib/intentions";
import { storedTimezone } from "@/lib/stored-reads";
import { toWallClockDate } from "@/lib/wall-clock";

/** How many events counted toward it in each of the last 8 weeks, oldest first. */
export const GET = apiRoute({
  input: z.object({ intentionId: z.string().min(1) }),
  handle: async ({ userId, input: { intentionId } }) => {
    // Event times are wall-clock, so "today" is too (see AGENTS.md).
    const referenceDate = toWallClockDate(new Date(), await storedTimezone(userId));
    const detail = await getIntentionDetail(db, { userId, intentionId, referenceDate });
    return orNotFound(detail, "That intention").weeklyStreak;
  },
});
