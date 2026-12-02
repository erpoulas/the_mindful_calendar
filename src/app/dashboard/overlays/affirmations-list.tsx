"use client";

import { Checklist } from "./checklist";

/**
 * The user's affirmations, centred like the dopamine menu's items: click
 * one to edit it in place, backspace it away to delete it, and type on the
 * blank line at the bottom to add one. Nothing gets ticked off or scheduled.
 */
export function AffirmationsList({
  items,
  addAction,
  editTextAction,
  deleteAction,
}: {
  items: { id: string; text: string }[];
  addAction: (formData: FormData) => Promise<void>;
  editTextAction: (affirmationId: string, formData: FormData) => Promise<void>;
  deleteAction: (affirmationId: string) => Promise<void>;
}) {
  return (
    <Checklist
      listId="affirmations"
      look="menu"
      canSchedule={false}
      items={items.map((affirmation) => ({ ...affirmation, done: false }))}
      addPlaceholder="Add an affirmation"
      addAction={(_listId, formData) => addAction(formData)}
      editTextAction={editTextAction}
      deleteAction={deleteAction}
    />
  );
}
