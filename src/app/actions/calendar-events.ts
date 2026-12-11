"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { CreateCalendarEventSchema } from "@/lib/calendar-event-schemas";
import { saveCalendarEventEdit, saveNewCalendarEvent } from "@/lib/calendar-event-saves";
import { deleteCalendarEvent, moveCalendarEvent } from "@/lib/calendar-events";
import { getCurrentUserId } from "@/lib/auth";
import { forgetStoredAfterSave } from "@/lib/stored-results";
import { db } from "@/lib/db";

export type CalendarEventFormState =
  | {
      errors?: {
        title?: string[];
        startAt?: string[];
        endAt?: string[];
        timeZone?: string[];
      };
    }
  | undefined;

function parseCalendarEventFormData(formData: FormData) {
  const rawStartAt = formData.get("startAt");
  const rawEndAt = formData.get("endAt");
  const rawProjectId = formData.get("projectId");

  return CreateCalendarEventSchema.safeParse({
    title: formData.get("title"),
    startAt: rawStartAt && String(rawStartAt).trim() !== "" ? `${rawStartAt}:00Z` : undefined,
    endAt: rawEndAt && String(rawEndAt).trim() !== "" ? `${rawEndAt}:00Z` : undefined,
    isAllDay: formData.get("isAllDay") === "on",
    location: formData.get("location") || undefined,
    notes: formData.get("notes") || undefined,
    projectId: rawProjectId && String(rawProjectId).trim() !== "" ? rawProjectId : undefined,
    intentionIds: formData.getAll("intentionIds"),
    timeZone: formData.get("timeZone") || undefined,
  });
}

export async function createCalendarEventAction(
  _state: CalendarEventFormState,
  formData: FormData,
): Promise<CalendarEventFormState> {
  const validated = parseCalendarEventFormData(formData);
  if (!validated.success) {
    return { errors: z.flattenError(validated.error).fieldErrors };
  }

  const userId = await getCurrentUserId();
  const postItId = formData.get("postItId");
  // A post-it dropped on the calendar leaves the board, its list item checked off.
  await saveNewCalendarEvent(db, {
    userId,
    input: validated.data,
    postItId: typeof postItId === "string" && postItId !== "" ? postItId : undefined,
  });

  forgetStoredAfterSave(userId, ["events", "postIts", "quickLists"]);
  redirect("/dashboard");
}

export async function updateCalendarEventAction(
  eventId: string,
  _state: CalendarEventFormState,
  formData: FormData,
): Promise<CalendarEventFormState> {
  const validated = parseCalendarEventFormData(formData);
  if (!validated.success) {
    return { errors: z.flattenError(validated.error).fieldErrors };
  }

  const userId = await getCurrentUserId();
  await saveCalendarEventEdit(db, { userId, eventId, input: validated.data });

  forgetStoredAfterSave(userId, ["events"]);
  redirect("/dashboard");
}

export async function deleteCalendarEventAction(eventId: string) {
  const userId = await getCurrentUserId();
  await deleteCalendarEvent(db, { userId, eventId });

  forgetStoredAfterSave(userId, ["events","journals"]);
  redirect("/dashboard");
}

// Called directly from the time-grid's drag handler (not a <form>), so it
// must not redirect -- the grid stays mounted and refreshes itself.
export async function moveCalendarEventAction(
  eventId: string,
  startAt: Date,
  endAt: Date | null,
) {
  const userId = await getCurrentUserId();
  await moveCalendarEvent(db, { userId, eventId, startAt, endAt });

  forgetStoredAfterSave(userId, ["events"]);
}
