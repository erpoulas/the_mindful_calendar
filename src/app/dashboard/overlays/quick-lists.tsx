import { Trash2 } from "lucide-react";
import {
  addQuickListItemAction,
  createQuickListAction,
  deleteQuickListAction,
  deleteQuickListItemAction,
  markQuickListOpenedAction,
  toggleQuickListItemAction,
  updateQuickListAction,
  updateQuickListItemTextAction,
} from "@/app/actions/quick-lists";
import { promoteQuickListItemToPostItAction } from "@/app/actions/post-its";
import { scheduleQuickListItemNowAction } from "@/app/actions/schedule-now";
import { ConfirmSubmitButton } from "@/components/confirm-submit-button";
import { buttonVariants } from "@/components/ui/button";
import { getCurrentUserId } from "@/lib/auth";
import { dashboardRoutes } from "@/lib/dashboard-routes";
import { pickRecentTabs } from "@/lib/recent-tabs";
import { storedQuickListDetail, storedQuickListPreviews, storedQuickLists } from "@/lib/stored-reads";
import { Checklist } from "./checklist";
import { EditableName } from "./editable-name";
import { NameTabs } from "./name-tabs";
import { NewNameButton } from "./new-name-button";
import { pageHeadingClassName } from "./photo-page-styles";
import { PopupEmptyState } from "./popup-empty-state";
import { QuickListPreviews } from "./quick-list-previews";
import { RememberOpened } from "./remember-opened";

// A list's name, twice the item text so it grows with the paper like the
// rest. Each of its lines is one ruled line tall, nudged down so the letters
// stand on the line.
const LIST_HEADING_CLASSES = `${pageHeadingClassName} text-[length:calc(var(--paper-text,15px)*2)]! relative top-[calc(var(--paper-line)/2-0.45em)] leading-(--paper-line)`;

export async function QuickListsView({ activeId }: { activeId?: string }) {
  const userId = await getCurrentUserId();
  // With a list picked in the URL, load it alongside the tabs. Otherwise the
  // most recently opened list is shown, which needs the tabs first.
  const [lists, pickedList] = await Promise.all([
    storedQuickLists(userId),
    activeId ? storedQuickListDetail(userId, activeId) : null,
  ]);
  const mostRecentId = lists[0]?.id;
  const list = activeId
    ? pickedList
    : mostRecentId
      ? await storedQuickListDetail(userId, mostRecentId)
      : null;
  const { tabs, hasMore } = pickRecentTabs(lists, list?.id);

  return (
    // Each row is one line of the ruled paper (--paper-line, set by the
    // popup frame), so the items below sit on its lines.
    <div className="flex flex-col">
      {/* One blank ruled line between the tabs and the list's name. */}
      <div className="mb-(--paper-line) flex">
        <NameTabs
          label="Lists"
          noun="list"
          items={tabs}
          activeId={list?.id}
          hrefFor={dashboardRoutes.quickLists}
          createAction={createQuickListAction}
          moreHref={hasMore ? dashboardRoutes.allQuickLists() : undefined}
        />
      </div>

      {lists.length === 0 && (
        <PopupEmptyState message="No lists yet. Groceries, packing, ideas: jot anything down.">
          <NewNameButton
            noun="list"
            createAction={createQuickListAction}
            className={`${buttonVariants({ size: "sm" })} rounded-full`}
            inputClassName="text-center"
          >
            Start a list
          </NewNameButton>
        </PopupEmptyState>
      )}

      {list && (
        <>
          {/* Opening the most recent list again changes nothing, so it isn't recorded. */}
          {list.id !== mostRecentId && <RememberOpened id={list.id} action={markQuickListOpenedAction} />}
          {/* Click the name to rename it in place. A long name wraps onto the
              next ruled line rather than being cut off. */}
          <div className="flex min-h-(--paper-line) items-start justify-between gap-3">
            <EditableName
              // A fresh box for each list, so switching tabs drops a half-typed name.
              key={list.id}
              id={list.id}
              name={list.name}
              label="List name"
              renameAction={updateQuickListAction}
              // wrap-anywhere lets even one long word wrap, so the name
              // never runs under the trash icon.
              className={`${LIST_HEADING_CLASSES} wrap-anywhere`}
            />
            {/* A small icon: deleting a list is rare, and the page is
                narrow, so the list's name gets the room. The Post-its list
                mirrors the post-its, so it has none. */}
            <div className="flex h-(--paper-line) shrink-0 items-end gap-1">
              {!list.isPostIts && (
                <form action={deleteQuickListAction.bind(null, list.id)}>
                  <ConfirmSubmitButton
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Delete list"
                    title="Delete list"
                    className="text-destructive"
                    confirmMessage="Delete this list and all its items? This can't be undone."
                  >
                    <Trash2 aria-hidden />
                  </ConfirmSubmitButton>
                </form>
              )}
            </div>
          </div>

          <Checklist
            listId={list.id}
            items={list.items.map(({ id, text, done }) => ({ id, text, done }))}
            addPlaceholder="New item"
            toggleAction={toggleQuickListItemAction}
            addAction={addQuickListItemAction}
            // Items on the Post-its list are post-its already.
            promoteToPostItAction={
              list.isPostIts ? undefined : promoteQuickListItemToPostItAction
            }
            editTextAction={updateQuickListItemTextAction}
            deleteAction={deleteQuickListItemAction}
            startNowAction={scheduleQuickListItemNowAction}
            // An empty list (such as one just made) is ready to type into.
            focusNewItem={list.items.length === 0}
          />
        </>
      )}
    </div>
  );
}

/** The "More" page: every list, most recently opened first. */
export async function AllQuickListsView() {
  const userId = await getCurrentUserId();
  const lists = await storedQuickListPreviews(userId);

  return (
    <div className="flex flex-col">
      <h3 className={`${LIST_HEADING_CLASSES} min-h-(--paper-line)`}>All lists</h3>
      <QuickListPreviews lists={lists} createAction={createQuickListAction} />
    </div>
  );
}
