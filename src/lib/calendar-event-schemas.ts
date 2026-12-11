import { z } from "zod";
import { KnownTimezone } from "./user-settings-schemas";

// Matches Google Calendar's own event title (summary) character limit.
export const TITLE_MAX_LENGTH = 1024;

export const CreateCalendarEventSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Title is required")
      .max(TITLE_MAX_LENGTH, `Keep it under ${TITLE_MAX_LENGTH} characters`),
    startAt: z.string().trim().min(1, "Start is required"),
    endAt: z.string().trim().optional(),
    isAllDay: z.boolean().optional(),
    location: z.string().trim().optional(),
    notes: z.string().trim().optional(),
    projectId: z.string().trim().optional(),
    intentionIds: z.array(z.string()).optional(),
    timeZone: KnownTimezone.optional(),
  })
  .refine(
    (data) => !data.startAt || !data.endAt || new Date(data.endAt) >= new Date(data.startAt),
    { error: "End time must be after start time", path: ["endAt"] },
  );

const DAY_MS = 24 * 60 * 60 * 1000;
/** Enough for a month view and the weeks preloaded around it. */
const MAX_RANGE_DAYS = 92;

/** Which events to load: from start up to (not including) end. */
export const CalendarEventRangeSchema = z
  .object({ start: z.coerce.date(), end: z.coerce.date() })
  .refine((range) => range.end > range.start, { error: "end must be after start", path: ["end"] })
  .refine((range) => range.end.getTime() - range.start.getTime() <= MAX_RANGE_DAYS * DAY_MS, {
    error: `Load at most ${MAX_RANGE_DAYS} days at once`,
    path: ["end"],
  });

/**
 * A new event: the form's fields, plus the id the browser gave it (so a
 * retried save can't make a second copy) and the post-it it came from, if any.
 */
export const NewCalendarEventSchema = CreateCalendarEventSchema.and(
  z.object({ id: z.uuid().optional(), postItId: z.string().min(1).optional() }),
);

/** A drag on the calendar: new times only. */
export const MoveCalendarEventSchema = z.object({
  startAt: z.coerce.date(),
  endAt: z.coerce.date().nullable(),
});
