"use client";

import { Button } from "@/components/ui/button";
import { useClosePanel } from "../panel-sheet";
import { useDeleteEvent } from "../use-event-saves";

/** Asks first, then the event leaves the calendar at once and deletes in the background. */
export function DeleteEventButton({ eventId }: { eventId: string }) {
  const deleteEvent = useDeleteEvent();
  const closePanel = useClosePanel();

  return (
    <Button
      type="button"
      variant="destructive"
      onClick={() => {
        if (!window.confirm("Delete this event? This can't be undone.")) return;
        deleteEvent.mutate({ eventId });
        closePanel();
      }}
    >
      Delete event
    </Button>
  );
}
