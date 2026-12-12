"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, buttonVariants } from "@/components/ui/button";
import { dashboardRoutes } from "@/lib/dashboard-routes";
import type { JournalDetail, JournalDetailEntry } from "@/lib/journal-detail";
import { findTodaysEntry, formatPageDate } from "@/lib/journal-page";
import { journalDetailQuery, journalsQuery, type StoredJournal } from "@/lib/journals-store";
import { pickRecentTabs } from "@/lib/recent-tabs";
import { settingsQuery } from "@/lib/settings-store";
import { BrowserLink, showAddress } from "../browser-link";
import { PanelLoading } from "../panel-loading";
import { DeleteJournalButton } from "./delete-journal-button";
import { EditableName } from "./editable-name";
import { JournalLog } from "./journal-log";
import { JournalPage } from "./journal-page";
import { JOURNAL_ROW_CLASS } from "./journal-art";
import { JournalPastPages } from "./journal-past-pages";
import { JournalScheduleControl } from "./journal-schedule-control";
import { NameTabs } from "./name-tabs";
import { NewNameButton } from "./new-name-button";
import { pageHeadingClassName } from "./photo-page-styles";
import { PopupEmptyState } from "./popup-empty-state";
import { RememberOpened } from "./remember-opened";
import { useJournalSaves } from "./use-journal-saves";

type Saves = ReturnType<typeof useJournalSaves>;

const textOf = (formData: FormData, field: string) => String(formData.get(field) ?? "").trim();

// Just what a page needs from an entry.
function pickPage(entry: JournalDetailEntry) {
  return { id: entry.id, content: entry.content, promptText: entry.promptText };
}

/**
 * The Journals popup, drawn from the browser's store: tabs for the most
 * recently opened journals (with "More" for the rest and "+" to start one),
 * the open journal's name (click to rename), and its pages as an adventure
 * log: today's page first (one per day, saving as you write, with the saved
 * prompts under it), then the earlier ones a page at a time. Switching
 * journals or screens only changes the address in the browser (?id=,
 * ?page=, ?view=past or all), so it needs no server trip.
 */
export function JournalsView() {
  const search = useSearchParams();
  const { data: journals, isError, refetch } = useQuery(journalsQuery);
  const timeZone = useQuery(settingsQuery).data?.timezone ?? "UTC";
  const saves = useJournalSaves();
  if (!journals) return isError ? <LoadFailed what="your journals" retry={refetch} /> : <PanelLoading />;

  const activeId = search.get("id") ?? undefined;
  const view = search.get("view");
  // Makes the journal, then opens it straight away.
  const createJournal = async (formData: FormData) =>
    showAddress(dashboardRoutes.journals(saves.createJournal(textOf(formData, "name"))));

  if (view === "all") return <AllJournals journals={journals} createJournal={createJournal} />;
  if (view === "past" && activeId) return <JournalPastPagesView journalId={activeId} timeZone={timeZone} />;

  // With none picked in the address, the most recently opened journal.
  const journal = activeId ? journals.find((one) => one.id === activeId) : journals[0];
  const { tabs, hasMore } = pickRecentTabs(journals, journal?.id);

  return (
    <div className="flex flex-col gap-5">
      <NameTabs
        label="Journals"
        noun="journal"
        items={tabs}
        activeId={journal?.id}
        hrefFor={dashboardRoutes.journals}
        createAction={createJournal}
        moreHref={hasMore ? dashboardRoutes.allJournals() : undefined}
        browserLinks
      />
      <LoadTabs journalIds={tabs.map((tab) => tab.id)} />

      {journals.length === 0 && (
        <PopupEmptyState message="No journals yet. Start one for anything you'd like to reflect on.">
          <NewNameButton
            noun="journal"
            createAction={createJournal}
            className={`${buttonVariants({ size: "sm" })} rounded-full`}
            inputClassName="text-center"
          >
            Start a journal
          </NewNameButton>
        </PopupEmptyState>
      )}

      {activeId && !journal && <p className="text-sm text-muted-foreground">This journal isn&apos;t here any more.</p>}

      {journal && (
        <OpenJournal
          // A fresh screen for each journal, so switching tabs drops a half-typed name or page.
          key={journal.id}
          journal={journal}
          isMostRecent={journal.id === journals[0]?.id}
          pageId={search.get("page") ?? undefined}
          timeZone={timeZone}
          saves={saves}
        />
      )}
    </div>
  );
}

/** Loads the journals behind the other tabs, so switching to one shows its pages at once. */
function LoadTabs({ journalIds }: { journalIds: string[] }) {
  const queryClient = useQueryClient();
  const key = journalIds.join(",");
  useEffect(() => {
    for (const journalId of key.split(",").filter(Boolean)) void queryClient.prefetchQuery(journalDetailQuery(journalId));
  }, [key, queryClient]);
  return null;
}

function LoadFailed({ what, retry }: { what: string; retry: () => unknown }) {
  return (
    <div className="flex flex-col items-start gap-2 text-sm text-muted-foreground">
      <p>Couldn&apos;t load {what}.</p>
      <Button type="button" variant="outline" size="sm" onClick={() => void retry()}>
        Try again
      </Button>
    </div>
  );
}

/** Its pages load the first time it's opened (the dashboard only brings the list). */
function useJournalDetail(journalId: string) {
  const { data, isError, refetch } = useQuery(journalDetailQuery(journalId));
  const failed = isError && !data && <LoadFailed what="this journal" retry={refetch} />;
  return { detail: data, failed };
}

function OpenJournal({
  journal,
  isMostRecent,
  pageId,
  timeZone,
  saves,
}: {
  journal: StoredJournal;
  isMostRecent: boolean;
  pageId?: string;
  timeZone: string;
  saves: Saves;
}) {
  const { detail, failed } = useJournalDetail(journal.id);

  return (
    <>
      {/* Opening the most recent journal again changes nothing, so it isn't recorded. */}
      {!isMostRecent && <RememberOpened id={journal.id} action={async (id) => saves.markOpened(id)} />}
      <div className="flex items-start justify-between gap-3">
        <EditableName
          id={journal.id}
          name={journal.name}
          label="Journal name"
          renameAction={async (id, formData) => saves.renameJournal(id, textOf(formData, "name"))}
          className={`${pageHeadingClassName} wrap-anywhere`}
        />
        {detail && (
          <DeleteJournalButton
            journalName={journal.name}
            entryCount={detail.entries.length}
            deleteAction={async (formData) => {
              saves.deleteJournal(journal.id, formData.get("pastEvents") === "delete" ? "delete" : "keep");
              showAddress(dashboardRoutes.journals());
            }}
          />
        )}
      </div>
      {failed || (detail ? <JournalPages detail={detail} pageId={pageId} timeZone={timeZone} saves={saves} /> : <PanelLoading />)}
    </>
  );
}

function JournalPages({
  detail,
  pageId,
  timeZone,
  saves,
}: {
  detail: JournalDetail;
  pageId?: string;
  timeZone: string;
  saves: Saves;
}) {
  // Today's page carries on all day; the rest are earlier pages.
  const todaysEntry = findTodaysEntry(detail.entries, timeZone);
  const earlierEntries = detail.entries.filter((entry) => entry !== todaysEntry);
  // A saved prompt to start a new page from, picked once each time the journal opens.
  const [suggestedPrompt] = useState(() =>
    detail.prompts.length > 0 ? detail.prompts[Math.floor(Math.random() * detail.prompts.length)].text : undefined,
  );
  const updateEntry = (entryId: string, formData: FormData) =>
    saves.updateEntry(entryId, {
      content: formData.has("content") ? String(formData.get("content")) : undefined,
      promptText: formData.has("promptText") ? String(formData.get("promptText")) : undefined,
    });

  return (
    <JournalLog
      // Opens on today's page, or the one picked in Past pages.
      key={pageId ?? ""}
      todayDate={formatPageDate(new Date(), timeZone)}
      pages={earlierEntries.map((entry) => ({ ...pickPage(entry), date: formatPageDate(entry.createdAt, timeZone) }))}
      openPageId={pageId}
      pastPagesHref={dashboardRoutes.pastJournalPages(detail.id)}
      updateAction={updateEntry}
      deleteAction={saves.deleteEntry}
      belowPage={
        <JournalScheduleControl
          schedule={detail.schedule}
          saveAction={async (formData) =>
            saves.setSchedule(detail.id, {
              weekdays: formData.getAll("weekdays").map(Number),
              startMinutes: Number(formData.get("startMinutes")),
              durationMinutes: Number(formData.get("durationMinutes")),
            })
          }
        />
      }
      today={
        <JournalPage
          entry={todaysEntry ? pickPage(todaysEntry) : undefined}
          suggestedPrompt={todaysEntry ? undefined : suggestedPrompt}
          savedPrompts={detail.prompts}
          createAction={(formData) => saves.createEntry(detail.id, String(formData.get("content") ?? ""))}
          updateAction={updateEntry}
          addPromptAction={async (formData) => saves.addPrompt(detail.id, textOf(formData, "text"))}
          deletePromptAction={async (promptId) => saves.deletePrompt(promptId)}
          deleteAction={saves.deleteEntry}
        />
      }
    />
  );
}

/** A journal's Past pages screen: its earlier pages, newest first. */
function JournalPastPagesView({ journalId, timeZone }: { journalId: string; timeZone: string }) {
  const { detail, failed } = useJournalDetail(journalId);
  if (failed) return failed;
  if (!detail) return <PanelLoading />;

  const todaysEntry = findTodaysEntry(detail.entries, timeZone);
  return (
    <div className="flex flex-col gap-5">
      <h2 className={`${pageHeadingClassName} wrap-anywhere`}>{detail.name}</h2>
      <JournalPastPages
        journalId={detail.id}
        pages={detail.entries
          .filter((entry) => entry !== todaysEntry)
          .map((entry) => ({ ...pickPage(entry), date: formatPageDate(entry.createdAt, timeZone) }))}
      />
    </div>
  );
}

/** The page of every journal, most recently opened first, opened from "More". */
function AllJournals({
  journals,
  createJournal,
}: {
  journals: StoredJournal[];
  createJournal: (formData: FormData) => Promise<void>;
}) {
  return (
    <div className="flex flex-col gap-5">
      <h2 className={pageHeadingClassName}>All journals</h2>
      <ul aria-label="All journals" className="flex flex-col gap-1.5">
        {journals.map((journal) => (
          <li key={journal.id}>
            <BrowserLink href={dashboardRoutes.journals(journal.id)} className={`${JOURNAL_ROW_CLASS} wrap-anywhere`}>
              {journal.name}
            </BrowserLink>
          </li>
        ))}
      </ul>
      <NewNameButton
        noun="journal"
        createAction={createJournal}
        className={`${buttonVariants({ size: "sm" })} self-start rounded-full`}
      >
        New journal
      </NewNameButton>
    </div>
  );
}
