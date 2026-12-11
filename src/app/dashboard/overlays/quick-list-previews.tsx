"use client";

import { Plus } from "lucide-react";
import { dashboardRoutes } from "@/lib/dashboard-routes";
import { BrowserLink } from "../browser-link";
import { NewNameButton } from "./new-name-button";

// One ruled line (see PanelArt's ruledLines); the list is nudged down like
// the checklist's so the letters stand on the lines.
const LINE_CLASSES = "block h-[var(--paper-line,2.25rem)] truncate leading-[var(--paper-line,2.25rem)]";

type ListPreview = {
  id: string;
  name: string;
  items: { id: string; text: string; done: boolean }[];
};

/** The "More" page: "+ New list", then every list given, each with its first two items. */
export function QuickListPreviews({
  lists,
  createAction,
}: {
  lists: ListPreview[];
  createAction: (formData: FormData) => Promise<void>;
}) {
  return (
    <ul className="relative top-[calc(var(--paper-line,2.25rem)/2-0.6em)] flex flex-col text-[length:var(--paper-text,15px)]">
      <li>
        <NewNameButton
          noun="list"
          createAction={createAction}
          className={`${LINE_CLASSES} flex w-full items-center gap-2 font-medium`}
          inputClassName="w-full!"
        >
          <Plus aria-hidden className="size-4" />
          New list
        </NewNameButton>
      </li>
      {lists.map((list) => (
        <li key={list.id}>
          <BrowserLink
            href={dashboardRoutes.quickLists(list.id)}
            className="block rounded-md transition hover:bg-white/50 active:bg-white/70"
          >
            <span className={`${LINE_CLASSES} font-semibold`}>{list.name}</span>
            {list.items.length === 0 ? (
              <span className={`${LINE_CLASSES} pl-4 text-muted-foreground italic`}>No items yet</span>
            ) : (
              list.items.slice(0, 2).map((item) => (
                <span
                  key={item.id}
                  className={`${LINE_CLASSES} pl-4 text-muted-foreground ${item.done ? "line-through" : ""}`}
                >
                  {item.text}
                </span>
              ))
            )}
          </BrowserLink>
        </li>
      ))}
    </ul>
  );
}
