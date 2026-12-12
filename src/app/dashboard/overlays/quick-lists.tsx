"use client";

import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { Trash2 } from "lucide-react";
import { scheduleQuickListItemNowAction } from "@/app/actions/schedule-now";
import { Button, buttonVariants } from "@/components/ui/button";
import { dashboardRoutes } from "@/lib/dashboard-routes";
import { quickListsQuery, type StoredQuickList } from "@/lib/quick-lists-store";
import { pickRecentTabs, recentFirst } from "@/lib/recent-tabs";
import { showAddress } from "../browser-link";
import { useClosePanel } from "../panel-sheet";
import { PanelLoading } from "../panel-loading";
import { Checklist } from "./checklist";
import { EditableName } from "./editable-name";
import { NameTabs } from "./name-tabs";
import { NewNameButton } from "./new-name-button";
import { pageHeadingClassName } from "./photo-page-styles";
import { PopupEmptyState } from "./popup-empty-state";
import { QuickListPreviews } from "./quick-list-previews";
import { RememberOpened } from "./remember-opened";
import { useQuickListSaves } from "./use-quick-list-saves";

// A list's name, twice the item text so it grows with the paper like the
// rest. Each of its lines is one ruled line tall, nudged down so the letters
// stand on the line.
const LIST_HEADING_CLASSES = `${pageHeadingClassName} text-[length:calc(var(--paper-text,15px)*2)]! relative top-[calc(var(--paper-line)/2-0.45em)] leading-(--paper-line)`;

const textOf = (formData: FormData, field = "text") => String(formData.get(field) ?? "").trim();

/**
 * The Quick Lists popup, drawn from the browser's store (filled in with the
 * dashboard). Switching lists only changes the address in the browser
 * (?id=, or ?view=all for the "More" page), so it needs no server trip.
 */
export function QuickListsPopup() {
  const search = useSearchParams();
  const { data } = useQuery(quickListsQuery);
  const saves = useQuickListSaves();
  if (!data) return <PanelLoading />;

  const lists = recentFirst(data);
  // Makes the list, then opens it straight away.
  const createList = async (formData: FormData) => showAddress(dashboardRoutes.quickLists(saves.createList(textOf(formData, "name"))));

  if (search.get("view") === "all") {
    return (
      <div className="flex flex-col">
        <h3 className={`${LIST_HEADING_CLASSES} min-h-(--paper-line)`}>All lists</h3>
        <QuickListPreviews lists={lists} createAction={createList} />
      </div>
    );
  }

  const activeId = search.get("id");
  // With none picked in the address, the most recently opened list.
  const list = activeId ? lists.find((one) => one.id === activeId) : lists[0];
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
          createAction={createList}
          moreHref={hasMore ? dashboardRoutes.allQuickLists() : undefined}
          browserLinks
        />
      </div>

      {lists.length === 0 && (
        <PopupEmptyState message="No lists yet. Groceries, packing, ideas: jot anything down.">
          <NewNameButton
            noun="list"
            createAction={createList}
            className={`${buttonVariants({ size: "sm" })} rounded-full`}
            inputClassName="text-center"
          >
            Start a list
          </NewNameButton>
        </PopupEmptyState>
      )}

      {list && <OpenList list={list} isMostRecent={list.id === lists[0]?.id} saves={saves} />}
    </div>
  );
}

function OpenList({
  list,
  isMostRecent,
  saves,
}: {
  list: StoredQuickList;
  isMostRecent: boolean;
  saves: ReturnType<typeof useQuickListSaves>;
}) {
  const closePanel = useClosePanel();
  const isDone = (itemId: string) => list.items.some((item) => item.id === itemId && item.done);

  return (
    <>
      {/* Opening the most recent list again changes nothing, so it isn't recorded. */}
      {!isMostRecent && <RememberOpened id={list.id} action={async (id) => saves.markOpened(id)} />}
      {/* Click the name to rename it in place. A long name wraps onto the
          next ruled line rather than being cut off. */}
      <div className="flex min-h-(--paper-line) items-start justify-between gap-3">
        <EditableName
          // A fresh box for each list, so switching tabs drops a half-typed name.
          key={list.id}
          id={list.id}
          name={list.name}
          label="List name"
          renameAction={async (id, formData) => saves.renameList(id, textOf(formData, "name"))}
          // wrap-anywhere lets even one long word wrap, so the name
          // never runs under the trash icon.
          className={`${LIST_HEADING_CLASSES} wrap-anywhere`}
        />
        {/* A small icon: deleting a list is rare, and the page is
            narrow, so the list's name gets the room. The Post-its list
            mirrors the post-its, so it has none. */}
        <div className="flex h-(--paper-line) shrink-0 items-end gap-1">
          {!list.isPostIts && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Delete list"
              title="Delete list"
              className="text-destructive"
              onClick={() => {
                if (!window.confirm("Delete this list and all its items? This can't be undone.")) return;
                saves.deleteList(list.id);
                closePanel();
              }}
            >
              <Trash2 aria-hidden />
            </Button>
          )}
        </div>
      </div>

      <Checklist
        listId={list.id}
        items={list.items}
        changesShowInItems
        addPlaceholder="New item"
        toggleAction={async (itemId) => saves.setDone(itemId, !isDone(itemId))}
        addAction={async (listId, formData) => saves.addItem(listId, textOf(formData))}
        // Items on the Post-its list are post-its already.
        promoteToPostItAction={list.isPostIts ? undefined : async (itemId) => saves.moveToPostIts(itemId)}
        editTextAction={async (itemId, formData) => saves.setText(itemId, textOf(formData))}
        deleteAction={async (itemId) => saves.deleteItem(itemId)}
        startNowAction={scheduleQuickListItemNowAction}
        // An empty list (such as one just made) is ready to type into.
        focusNewItem={list.items.length === 0}
      />
    </>
  );
}
