"use client";

import { useRef, useState, useTransition } from "react";
import { Check } from "lucide-react";
import { dashboardRoutes } from "@/lib/dashboard-routes";
import { isPendingItem, pendingItemId } from "@/lib/optimistic-list";
import { PostItIconButton, RowActions, ScheduleIconLink, StartNowButton } from "./item-actions";
import { saveInBackground, useOptimisticList } from "./use-optimistic-list";

export type ChecklistItem = { id: string; text: string; done: boolean };

// One row per ruled line. A popup whose paper art has ruled lines sets
// --paper-line to their spacing (see PanelArt's ruledLines), so each line of
// an item's text lands on a line of the paper; elsewhere rows are 2.25rem.
// The text is the same for an item, its edit box and the blank line.
// Very long words wrap too, so nothing pushes the list sideways.
const ITEM_TEXT_CLASSES = "min-w-0 text-[length:var(--paper-text,15px)] leading-[var(--paper-line,2.25rem)] wrap-break-word";
// Holds a tick circle in the middle of an item's first line.
const CIRCLE_SLOT_CLASSES = "flex h-[var(--paper-line,2.25rem)] shrink-0 items-center";

/**
 * A project's tasks or a quick list's items, laid out like Apple Reminders:
 * round tick circles, Schedule and post-it icons that show when you hover a
 * row, and a blank line at the bottom where you type a new item and press
 * Enter (the line empties, ready for the next one). Ticking, adding and
 * moving an item to the post-its change the list on screen at once and save
 * in the background. With `editTextAction`, clicking an item's text turns it
 * into a text box that grows with what you type; with `deleteAction`,
 * backspacing all its text away deletes the item and moves up to the end of
 * the one above, so holding Backspace can clear the whole list, like Notes.
 * Without `toggleAction` (the dopamine menu), items can't be ticked off, and
 * `renderBullet` draws what sits in the circle's place instead. The "menu"
 * look has no circles or bullets at all and centres each item, like the
 * dishes on a restaurant menu, with `renderNote` as a small line under it.
 */
// On a phone's touch screen, a menu item's icons get their own line under
// it, so they don't squeeze the item to a word per line.
const MENU_ROW_WRAPS_ON_PHONE_TOUCH = "max-sm:[@media(hover:none)]:flex-wrap max-sm:[@media(hover:none)]:gap-y-0";
const MENU_ICONS_UNDER_ON_PHONE_TOUCH = "max-sm:[@media(hover:none)]:basis-full max-sm:[@media(hover:none)]:justify-center";

export function Checklist<Item extends ChecklistItem>({
  listId,
  items,
  addPlaceholder,
  toggleAction,
  addAction,
  promoteToPostItAction,
  editTextAction,
  deleteAction,
  startNowAction,
  scheduleProjectId,
  scheduleHref,
  canSchedule = true,
  renderBullet,
  renderExtraActions,
  renderNote,
  look = "checklist",
  focusNewItem = false,
  changesShowInItems = false,
}: {
  listId: string;
  items: Item[];
  /** The blank line's hint and label, e.g. "New item". */
  addPlaceholder: string;
  /** Ticks an item off or back on; without it, items have no tick circle. */
  toggleAction?: (itemId: string) => Promise<void>;
  addAction: (listId: string, formData: FormData) => Promise<void>;
  /** Quick lists only: turns an item into a post-it, taking it off the list. */
  promoteToPostItAction?: (itemId: string) => Promise<void>;
  /** Makes a 1-hour event from the item, starting now. */
  startNowAction?: (itemId: string) => Promise<void>;
  /** Saves an item's edited text. */
  editTextAction?: (itemId: string, formData: FormData) => Promise<void>;
  /** Deletes an item whose text was cleared away. */
  deleteAction?: (itemId: string) => Promise<void>;
  /** Projects only: new events scheduled from a task count toward the project. */
  scheduleProjectId?: string;
  /** Where an item's Schedule icon goes, if not the plain New event form. */
  scheduleHref?: (item: Item) => string;
  /** False for lines that aren't things to do (affirmations): no Schedule icon. */
  canSchedule?: boolean;
  /** Drawn in the tick circle's place when there's no `toggleAction`. */
  renderBullet?: (item: Item) => React.ReactNode;
  /** More icons at the end of a saved item's hover icons. */
  renderExtraActions?: (item: Item) => React.ReactNode;
  /** A small line under a saved item's text, like a dish's description. */
  renderNote?: (item: Item) => React.ReactNode;
  /** "menu": no circles or bullets, and each item centred. */
  look?: "checklist" | "menu";
  /** Puts the cursor on the blank line, e.g. in a list that was just made. */
  focusNewItem?: boolean;
  /**
   * The items come from the browser's store, which shows each change at
   * once itself, so the list doesn't add its own copy of the change.
   */
  changesShowInItems?: boolean;
}) {
  const [optimisticItems, changeOptimisticList] = useOptimisticList(items);
  const shownItems = changesShowInItems ? items : optimisticItems;
  const changeList: typeof changeOptimisticList = (change) => {
    if (!changesShowInItems) changeOptimisticList(change);
  };
  const addFormRef = useRef<HTMLFormElement>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  // Clicking an item selects all its text; arriving by Backspace puts the
  // cursor at the end instead, ready to take off the next letter.
  const cursorAtEndRef = useRef(false);
  // The item just deleted by Backspace, whose box closing mustn't save it.
  const deletedByBackspaceRef = useRef<string | null>(null);
  const [, startTransition] = useTransition();
  const canBackspaceAway = Boolean(deleteAction && editTextAction);
  const menu = look === "menu";
  const textAlign = menu ? "text-center" : "text-left";
  const hasRowActions = Boolean(canSchedule || startNowAction || promoteToPostItAction || renderExtraActions);

  function startEditing(itemId: string | null, { cursorAtEnd = false } = {}) {
    cursorAtEndRef.current = cursorAtEnd;
    setEditingId(itemId);
  }

  // The nearest saved item above (an item still being added can't be edited yet).
  function savedItemAbove(index: number) {
    return shownItems.slice(0, index).findLast((item) => !isPendingItem(item.id));
  }

  function deleteItem(item: Item) {
    if (!deleteAction) return;
    startTransition(async () => {
      changeList({ type: "remove", id: item.id });
      await saveInBackground(() => deleteAction(item.id));
    });
  }

  function backspaceAway(item: Item, index: number) {
    deletedByBackspaceRef.current = item.id;
    deleteItem(item);
    startEditing(savedItemAbove(index)?.id ?? null, { cursorAtEnd: true });
  }

  function saveText(item: Item, formData: FormData) {
    if (deletedByBackspaceRef.current === item.id) return;
    setEditingId(null);
    const text = String(formData.get("text") ?? "").trim();
    // Clearing the text deletes the item, like Reminders. Without a way to
    // delete (or left unchanged), the box just closes.
    if (!text && deleteAction) {
      deleteItem(item);
      return;
    }
    if (!editTextAction || !text || text === item.text) return;
    startTransition(async () => {
      changeList({ type: "rename", id: item.id, text });
      await saveInBackground(() => editTextAction(item.id, formData));
    });
  }

  async function add(formData: FormData) {
    const text = String(formData.get("text") ?? "").trim();
    if (!text) return;
    // Only the fields every item has; the server's fresh list fills in the rest.
    changeList({ type: "add", item: { id: pendingItemId(), text, done: false } as Item });
    addFormRef.current?.reset();
    await saveInBackground(() => addAction(listId, formData));
  }

  return (
    <>
      {/* No divider lines: the popups' paper art already has its own. The
          small nudge down sets the text on the ruled line rather than
          floating in the middle of the gap between two lines. */}
      <ul className="relative top-[calc(var(--paper-line,2.25rem)/2-0.6em)] flex flex-col text-[15px]">
        {shownItems.map((item, index) => {
          const saved = !isPendingItem(item.id);
          return (
            <li
              key={item.id}
              className={`group relative flex items-start gap-3 ${menu ? MENU_ROW_WRAPS_ON_PHONE_TOUCH : ""}`}
            >
              {menu ? null : toggleAction ? (
                <form
                  className={CIRCLE_SLOT_CLASSES}
                  action={async () => {
                    changeList({ type: "toggle", id: item.id });
                    await saveInBackground(() => toggleAction(item.id));
                  }}
                >
                  <button
                    type="submit"
                    disabled={!saved}
                    aria-label={item.done ? "Mark not done" : "Mark done"}
                    className={`flex size-5 items-center justify-center rounded-full border-2 transition ${
                      item.done
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-muted-foreground/40 hover:border-primary"
                    }`}
                  >
                    {item.done && <Check className="size-3" strokeWidth={3} aria-hidden />}
                  </button>
                </form>
              ) : (
                <span className={CIRCLE_SLOT_CLASSES}>{renderBullet?.(item)}</span>
              )}
              {editingId === item.id ? (
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    saveText(item, new FormData(event.currentTarget));
                  }}
                  className="min-w-0 flex-1"
                >
                  <textarea
                    name="text"
                    rows={1}
                    autoFocus
                    defaultValue={item.text}
                    aria-label="Item text"
                    onFocus={(event) => {
                      const box = event.currentTarget;
                      if (cursorAtEndRef.current) box.setSelectionRange(box.value.length, box.value.length);
                      else box.select();
                    }}
                    // Leaving the box saves; Enter saves, Escape throws the edit away.
                    onBlur={(event) => event.currentTarget.form?.requestSubmit()}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        event.currentTarget.blur();
                      } else if (event.key === "Backspace" && event.currentTarget.value === "") {
                        // One more Backspace on an empty box deletes the item
                        // and carries on into the one above.
                        event.preventDefault();
                        if (canBackspaceAway) backspaceAway(item, index);
                        else event.currentTarget.blur();
                      } else if (event.key === "Escape") {
                        // Keep Escape from also closing the popup.
                        event.stopPropagation();
                        event.currentTarget.value = item.text;
                        event.currentTarget.blur();
                      }
                    }}
                    className={`${ITEM_TEXT_CLASSES} ${textAlign} field-sizing-content block w-full resize-none rounded-sm bg-primary/5 outline-none`}
                  />
                </form>
              ) : (
                <div className={`flex min-w-0 flex-1 flex-col ${textAlign}`}>
                  {editTextAction && saved ? (
                    <button
                      type="button"
                      onClick={() => startEditing(item.id)}
                      className={`${ITEM_TEXT_CLASSES} cursor-text ${textAlign} ${
                        item.done ? "text-muted-foreground line-through" : ""
                      }`}
                    >
                      {item.text}
                    </button>
                  ) : (
                    <span className={`${ITEM_TEXT_CLASSES} ${item.done ? "text-muted-foreground line-through" : ""}`}>
                      {item.text}
                    </span>
                  )}
                  {saved && renderNote?.(item)}
                </div>
              )}
              {/* With a mouse, the icons float over the end of the row on
                  hover, so the text gets the full width; touch screens
                  (no hover) keep them beside the text. They're hidden while
                  the item is being edited, so they don't cover its text. */}
              {editingId !== item.id && hasRowActions && (
                <RowActions
                  className={`absolute top-[calc((var(--paper-line,2.25rem)-1.75rem)/2)] right-0 rounded-lg bg-white/95 px-0.5 shadow-sm [@media(hover:none)]:static [@media(hover:none)]:bg-transparent [@media(hover:none)]:shadow-none ${
                    menu ? MENU_ICONS_UNDER_ON_PHONE_TOUCH : ""
                  }`}
                >
                  {canSchedule && (
                    <ScheduleIconLink
                      href={
                        scheduleHref?.(item) ??
                        dashboardRoutes.newEvent({ title: item.text, projectId: scheduleProjectId })
                      }
                    />
                  )}
                  {startNowAction && saved && (
                    <StartNowButton itemId={item.id} startNowAction={startNowAction} />
                  )}
                  {promoteToPostItAction && saved && (
                    <form
                      action={async () => {
                        changeList({ type: "remove", id: item.id });
                        await saveInBackground(() => promoteToPostItAction(item.id));
                      }}
                    >
                      <PostItIconButton label="Move to post-its" />
                    </form>
                  )}
                  {saved && renderExtraActions?.(item)}
                </RowActions>
              )}
            </li>
          );
        })}
        {/* The blank line: type and press Enter to add. The box keeps focus
            and empties, so you can type the next item straight away. */}
        <li className="flex items-start gap-3">
          {!menu && (
            <span className={CIRCLE_SLOT_CLASSES}>
              <span
                aria-hidden
                className="size-5 rounded-full border-2 border-dashed border-muted-foreground/30"
              />
            </span>
          )}
          <form ref={addFormRef} action={add} className="flex-1">
            <input
              name="text"
              placeholder={addPlaceholder}
              aria-label={addPlaceholder}
              autoComplete="off"
              autoFocus={focusNewItem}
              // Backspace on the empty line steps up into the last item.
              onKeyDown={(event) => {
                if (event.key !== "Backspace" || event.currentTarget.value !== "" || !canBackspaceAway) return;
                const last = savedItemAbove(shownItems.length);
                if (!last) return;
                event.preventDefault();
                startEditing(last.id, { cursorAtEnd: true });
              }}
              className={`${ITEM_TEXT_CLASSES} ${textAlign} block h-[var(--paper-line,2.25rem)] w-full bg-transparent outline-none placeholder:text-muted-foreground/70`}
            />
          </form>
        </li>
      </ul>
    </>
  );
}
