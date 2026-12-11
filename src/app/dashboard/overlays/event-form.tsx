"use client";

import { useState, type FormEvent } from "react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { parseCalendarEventForm } from "@/lib/calendar-event-form";
import { TITLE_MAX_LENGTH } from "@/lib/calendar-event-schemas";
import { findIntentionColor } from "@/lib/intention-colors";
import { useClosePanel } from "../panel-sheet";
import { useSaveEventForm, type EventFormSaveAs } from "../use-event-saves";
import { LocationSearch } from "./location-search";

type FieldErrors = Partial<Record<string, string[]>>;

/**
 * The New/Edit event form. It checks what you typed here, then closes at
 * once: the calendar shows the event straight away while it saves.
 */
export function EventForm({
  saveAs,
  heading,
  submitLabel,
  projects,
  intentions,
  initialValues,
  mainTimeZone,
  suggestPlaces,
}: {
  saveAs: EventFormSaveAs;
  heading: string;
  submitLabel: string;
  projects: { id: string; title: string }[];
  intentions: { id: string; name: string; color: string | null; createdAt: Date }[];
  initialValues?: {
    title: string;
    startAt: Date | null;
    endAt: Date | null;
    isAllDay: boolean;
    location: string | null;
    notes: string | null;
    projectId: string | null;
    intentionIds: string[];
    /** The zone the times above are shown in; null = the main zone. */
    timeZone: string | null;
  };
  /** The user's timezone from Account settings, the default for new events. */
  mainTimeZone: string;
  /** Whether the Location field suggests real places (place search is set up). */
  suggestPlaces: boolean;
}) {
  const save = useSaveEventForm(saveAs, { mainTimeZone, intentions });
  const closePanel = useClosePanel();
  const [errors, setErrors] = useState<FieldErrors>({});
  const selectedIntentionIds = new Set(initialValues?.intentionIds ?? []);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const checked = parseCalendarEventForm(new FormData(event.currentTarget));
    if (!checked.success) {
      setErrors(z.flattenError(checked.error).fieldErrors);
      return;
    }
    save(checked.data);
    closePanel();
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3 rounded border p-4">
      <h2 className="text-lg font-medium">{heading}</h2>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="title">Title</Label>
        <Input
          id="title"
          name="title"
          placeholder="e.g. Dentist appointment"
          defaultValue={initialValues?.title}
          required
          maxLength={TITLE_MAX_LENGTH}
        />
        {errors.title && (
          <p className="text-sm text-red-600">{errors.title[0]}</p>
        )}
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="isAllDay"
          defaultChecked={initialValues?.isAllDay}
        />
        All day
      </label>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="startAt">Start</Label>
        <Input
          id="startAt"
          name="startAt"
          type="datetime-local"
          defaultValue={initialValues?.startAt?.toISOString().slice(0, 16)}
          required
        />
        {errors.startAt && (
          <p className="text-sm text-red-600">{errors.startAt[0]}</p>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="endAt">End (optional)</Label>
        <Input
          id="endAt"
          name="endAt"
          type="datetime-local"
          defaultValue={initialValues?.endAt?.toISOString().slice(0, 16)}
        />
        {errors.endAt && (
          <p className="text-sm text-red-600">{errors.endAt[0]}</p>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="timeZone">Time zone</Label>
        <select
          id="timeZone"
          name="timeZone"
          defaultValue={initialValues?.timeZone ?? mainTimeZone}
          className="h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm"
        >
          {Intl.supportedValuesOf("timeZone").map((tz) => (
            <option key={tz} value={tz}>
              {tz === mainTimeZone ? `${tz} (your timezone)` : tz}
            </option>
          ))}
        </select>
        <p className="text-xs text-muted-foreground">
          Start and end are in this time zone. Ignored for all-day events.
        </p>
        {errors.timeZone && (
          <p className="text-sm text-red-600">{errors.timeZone[0]}</p>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="location">Location (optional)</Label>
        <LocationSearch
          id="location"
          name="location"
          defaultValue={initialValues?.location ?? undefined}
          suggestPlaces={suggestPlaces}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="notes">Notes (optional)</Label>
        <textarea
          id="notes"
          name="notes"
          rows={3}
          defaultValue={initialValues?.notes ?? undefined}
          className="w-full rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="projectId">Project (optional)</Label>
        <select
          id="projectId"
          name="projectId"
          defaultValue={initialValues?.projectId ?? ""}
          className="h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm"
        >
          <option value="">— None —</option>
          {projects.map((project) => (
            <option key={project.id} value={project.id}>
              {project.title}
            </option>
          ))}
        </select>
      </div>

      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1 text-sm font-medium">Intentions (optional)</legend>
        {intentions.map((intention) => {
          // The same dot as the intentions list, so you can see which color
          // the event will be on the calendar.
          const color = findIntentionColor(intention.color);
          return (
            <label key={intention.id} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="intentionIds"
                value={intention.id}
                defaultChecked={selectedIntentionIds.has(intention.id)}
              />
              {color && (
                <span
                  className="h-3 w-3 rounded-full"
                  style={{ backgroundColor: color.hex }}
                  title={color.name}
                />
              )}
              {intention.name}
            </label>
          );
        })}
      </fieldset>

      <Button type="submit">{submitLabel}</Button>
    </form>
  );
}
