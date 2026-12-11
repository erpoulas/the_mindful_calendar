import { notFound } from "next/navigation";
import { getCurrentUserId } from "@/lib/auth";
import { isPlaceSearchConfigured } from "@/lib/place-search";
import { storedCalendarEvent, storedIntentions, storedProjects, storedTimezone } from "@/lib/stored-reads";
import { convertWallClock } from "@/lib/wall-clock";
import { DeleteEventButton } from "./delete-event-button";
import { EventForm } from "./event-form";

export async function NewEventView({
  date,
  title,
  postItId,
  projectId,
  intentionId,
}: {
  date?: string;
  title?: string;
  postItId?: string;
  projectId?: string;
  /** Ticked already, e.g. a dopamine-menu item's intention. */
  intentionId?: string;
}) {
  const userId = await getCurrentUserId();
  const [projects, intentions, mainTimeZone] = await Promise.all([
    storedProjects(userId),
    storedIntentions(userId),
    storedTimezone(userId),
  ]);

  // A date (from a post-it dropped on the month view) makes an all-day event.
  const initialValues =
    date || title || projectId || intentionId
      ? {
          title: title ?? "",
          startAt: date ? new Date(`${date}T00:00:00Z`) : null,
          endAt: null,
          isAllDay: Boolean(date),
          location: null,
          notes: null,
          projectId: projectId ?? null,
          intentionIds: intentionId ? [intentionId] : [],
          timeZone: null,
        }
      : undefined;

  return (
    <EventForm
      saveAs={{ kind: "new", postItId }}
      heading="New event"
      submitLabel="Add event"
      projects={projects}
      intentions={intentions}
      initialValues={initialValues}
      mainTimeZone={mainTimeZone}
      suggestPlaces={isPlaceSearchConfigured()}
    />
  );
}

export async function EditEventView({ id }: { id: string }) {
  const userId = await getCurrentUserId();

  const [event, projects, intentions, mainTimeZone] = await Promise.all([
    storedCalendarEvent(userId, id),
    storedProjects(userId),
    storedIntentions(userId),
    storedTimezone(userId),
  ]);

  if (!event) notFound();

  // Times are stored on the main zone's clock; show them on the clock of the
  // zone they were entered in, as Google Calendar does.
  const eventTimeZone = event.isAllDay ? mainTimeZone : (event.timeZone ?? mainTimeZone);
  const toEventZone = (time: Date | null) =>
    time && convertWallClock(time, mainTimeZone, eventTimeZone);

  return (
    <div className="flex flex-col gap-4">
      <EventForm
        // Opened again before an edit's save finished, it shows the old
        // copy first; this swaps in a fresh form once the new one arrives.
        key={event.updatedAt.toISOString()}
        saveAs={{ kind: "edit", eventId: id }}
        heading="Edit event"
        submitLabel="Save"
        projects={projects}
        intentions={intentions}
        initialValues={{
          title: event.title,
          startAt: toEventZone(event.startAt),
          endAt: toEventZone(event.endAt),
          isAllDay: event.isAllDay,
          location: event.location,
          notes: event.notes,
          projectId: event.projectId,
          intentionIds: event.intentions.map((ei) => ei.intentionId),
          timeZone: event.isAllDay ? null : event.timeZone,
        }}
        mainTimeZone={mainTimeZone}
        suggestPlaces={isPlaceSearchConfigured()}
      />

      <DeleteEventButton eventId={id} />
    </div>
  );
}
