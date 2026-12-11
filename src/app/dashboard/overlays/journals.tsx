import Link from "next/link";
import { notFound } from "next/navigation";
import {
  addJournalPromptAction,
  createJournalAction,
  createJournalEntryAction,
  deleteJournalAction,
  deleteJournalEntryAction,
  deleteJournalPromptAction,
  markJournalOpenedAction,
  setJournalScheduleAction,
  updateJournalAction,
  updateJournalEntryAction,
} from "@/app/actions/journals";
import { buttonVariants } from "@/components/ui/button";
import { getCurrentUserId } from "@/lib/auth";
import { db } from "@/lib/db";
import { dashboardRoutes } from "@/lib/dashboard-routes";
import { findTodaysEntry, formatPageDate } from "@/lib/journal-page";
import { getRandomJournalPrompt } from "@/lib/journals";
import { pickRecentTabs } from "@/lib/recent-tabs";
import { storedJournalDetail, storedJournals, storedTimezone } from "@/lib/stored-reads";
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

// Just what a page needs from an entry, so nothing else is sent to the browser.
function pickPage(entry: { id: string; content: string | null; promptText: string | null }) {
  return { id: entry.id, content: entry.content, promptText: entry.promptText };
}

/**
 * The Journals popup, like Quick Lists: tabs for the most recently opened
 * journals (with "More" for the rest and "+" to start one), the open
 * journal's name (click to rename),
 * and its pages as an adventure log: today's page first (one per day, saving
 * as you write, with the saved prompts under it), then the earlier ones a
 * page at a time, searchable and editable the same way.
 */
export async function JournalsView({ activeId, pageId }: { activeId?: string; pageId?: string }) {
  const userId = await getCurrentUserId();
  // With a journal picked in the URL, load it alongside the tabs. Otherwise
  // the most recently opened journal is shown, which needs the tabs first.
  const [journals, pickedJournal, timeZone] = await Promise.all([
    storedJournals(userId),
    activeId ? storedJournalDetail(userId, activeId) : null,
    storedTimezone(userId),
  ]);
  const mostRecentId = journals[0]?.id;
  const journal = activeId
    ? pickedJournal
    : mostRecentId
      ? await storedJournalDetail(userId, mostRecentId)
      : null;
  if (activeId && !journal) notFound();
  const { tabs, hasMore } = pickRecentTabs(journals, journal?.id);

  // Today's page carries on all day; the rest are earlier pages.
  const todaysEntry = journal && findTodaysEntry(journal.entries, timeZone);
  const earlierEntries = journal?.entries.filter((entry) => entry !== todaysEntry) ?? [];
  // A saved prompt to start a new page from, picked fresh each time the
  // journal opens (a random pick, so it's never stored like the reads above).
  const suggestedPrompt =
    journal && !todaysEntry
      ? (await getRandomJournalPrompt(db, { userId, journalId: journal.id }))?.text
      : undefined;

  return (
    <div className="flex flex-col gap-5">
      <NameTabs
        label="Journals"
        noun="journal"
        items={tabs}
        activeId={journal?.id}
        hrefFor={dashboardRoutes.journals}
        createAction={createJournalAction}
        moreHref={hasMore ? dashboardRoutes.allJournals() : undefined}
      />

      {!journal && (
        <PopupEmptyState message="No journals yet. Start one for anything you'd like to reflect on.">
          <NewNameButton
            noun="journal"
            createAction={createJournalAction}
            className={`${buttonVariants({ size: "sm" })} rounded-full`}
            inputClassName="text-center"
          >
            Start a journal
          </NewNameButton>
        </PopupEmptyState>
      )}

      {journal && (
        <>
          {/* Opening the most recent journal again changes nothing, so it isn't recorded. */}
          {journal.id !== mostRecentId && <RememberOpened id={journal.id} action={markJournalOpenedAction} />}
          <div className="flex items-start justify-between gap-3">
            <EditableName
              // A fresh box for each journal, so switching tabs drops a half-typed name.
              key={journal.id}
              id={journal.id}
              name={journal.name}
              label="Journal name"
              renameAction={updateJournalAction}
              className={`${pageHeadingClassName} wrap-anywhere`}
            />
            <DeleteJournalButton
              key={`delete-${journal.id}`}
              journalName={journal.name}
              entryCount={journal.entries.length}
              deleteAction={deleteJournalAction.bind(null, journal.id)}
            />
          </div>

          <JournalLog
            // A fresh log for each journal, opening on today's page or the one picked in Past pages.
            key={`log-${journal.id}-${pageId ?? ""}`}
            todayDate={formatPageDate(new Date(), timeZone)}
            pages={earlierEntries.map((entry) => ({
              ...pickPage(entry),
              date: formatPageDate(entry.createdAt, timeZone),
            }))}
            openPageId={pageId}
            pastPagesHref={dashboardRoutes.pastJournalPages(journal.id)}
            updateAction={updateJournalEntryAction}
            deleteAction={deleteJournalEntryAction}
            belowPage={
              <JournalScheduleControl
                key={`schedule-${journal.id}`}
                schedule={
                  journal.schedule && {
                    weekdays: journal.schedule.weekdays,
                    startMinutes: journal.schedule.startMinutes,
                    durationMinutes: journal.schedule.durationMinutes,
                  }
                }
                saveAction={setJournalScheduleAction.bind(null, journal.id)}
              />
            }
            today={
              <JournalPage
                // One page per journal; it keeps its own text while it saves.
                key={journal.id}
                entry={todaysEntry ? pickPage(todaysEntry) : undefined}
                suggestedPrompt={suggestedPrompt}
                savedPrompts={journal.prompts.map(({ id, text }) => ({ id, text }))}
                createAction={createJournalEntryAction.bind(null, journal.id)}
                updateAction={updateJournalEntryAction}
                addPromptAction={addJournalPromptAction.bind(null, journal.id)}
                deletePromptAction={deleteJournalPromptAction}
                deleteAction={deleteJournalEntryAction}
              />
            }
          />
        </>
      )}
    </div>
  );
}

/** A journal's Past pages screen: its earlier pages, newest first. */
export async function JournalPastPagesView({ journalId }: { journalId: string }) {
  const userId = await getCurrentUserId();
  const [journal, timeZone] = await Promise.all([
    storedJournalDetail(userId, journalId),
    storedTimezone(userId),
  ]);
  if (!journal) notFound();

  const todaysEntry = findTodaysEntry(journal.entries, timeZone);
  return (
    <div className="flex flex-col gap-5">
      <h2 className={`${pageHeadingClassName} wrap-anywhere`}>{journal.name}</h2>
      <JournalPastPages
        journalId={journal.id}
        pages={journal.entries
          .filter((entry) => entry !== todaysEntry)
          .map((entry) => ({ ...pickPage(entry), date: formatPageDate(entry.createdAt, timeZone) }))}
      />
    </div>
  );
}

/** The page of every journal, most recently opened first, opened from "More". */
export async function AllJournalsView() {
  const journals = await storedJournals(await getCurrentUserId());

  return (
    <div className="flex flex-col gap-5">
      <h2 className={pageHeadingClassName}>All journals</h2>
      <ul aria-label="All journals" className="flex flex-col gap-1.5">
        {journals.map((journal) => (
          <li key={journal.id}>
            <Link href={dashboardRoutes.journals(journal.id)} prefetch className={`${JOURNAL_ROW_CLASS} wrap-anywhere`}>
              {journal.name}
            </Link>
          </li>
        ))}
      </ul>
      <NewNameButton
        noun="journal"
        createAction={createJournalAction}
        className={`${buttonVariants({ size: "sm" })} self-start rounded-full`}
      >
        New journal
      </NewNameButton>
    </div>
  );
}
