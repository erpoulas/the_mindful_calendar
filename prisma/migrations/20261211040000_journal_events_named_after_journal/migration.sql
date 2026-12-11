-- Journal pages' calendar events are titled with their journal's name, no
-- longer the page's prompt. Rename the ones already there; moving updatedAt
-- makes the next Google sync rename them there too.
UPDATE "CalendarEvent" AS event
SET "title" = journal."name", "updatedAt" = CURRENT_TIMESTAMP
FROM "JournalEntry" AS entry
JOIN "Journal" AS journal ON journal."id" = entry."journalId"
WHERE entry."calendarEventId" = event."id" AND event."title" <> journal."name";
