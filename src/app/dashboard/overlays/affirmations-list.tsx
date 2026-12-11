"use client";

import { Checklist } from "./checklist";
import { useAffirmationListSaves } from "./use-affirmation-saves";

const textOf = (formData: FormData) => String(formData.get("text") ?? "").trim();

/**
 * The user's affirmations, centred like the dopamine menu's items: click
 * one to edit it in place, backspace it away to delete it, and type on the
 * blank line at the bottom to add one. Nothing gets ticked off or scheduled.
 * Each change shows at once and saves in the background.
 */
export function AffirmationsList({ items }: { items: { id: string; text: string }[] }) {
  const saves = useAffirmationListSaves();

  return (
    <Checklist
      listId="affirmations"
      look="menu"
      canSchedule={false}
      changesShowInItems
      items={items.map((affirmation) => ({ ...affirmation, done: false }))}
      addPlaceholder="Add an affirmation"
      addAction={async (_listId, formData) => saves.add(textOf(formData))}
      editTextAction={async (id, formData) => saves.rename(id, textOf(formData))}
      deleteAction={async (id) => saves.remove(id)}
    />
  );
}
