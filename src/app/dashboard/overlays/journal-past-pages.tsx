"use client";

import Link from "next/link";
import { useState } from "react";
import { Search } from "lucide-react";
import { dashboardRoutes } from "@/lib/dashboard-routes";
import { pageFirstLine, searchJournalPages } from "@/lib/journal-page";

type PastPage = {
  id: string;
  /** "Thursday, November 26", already in the user's time zone. */
  date: string;
  content: string | null;
  promptText: string | null;
};

const ROW_CLASS =
  "block w-full rounded-xl border border-amber-900/10 bg-white/55 px-3 py-2 text-left transition hover:bg-white";
const DATE_CLASS = "block text-xs tracking-wide text-amber-900/70 uppercase";

/**
 * Every earlier page of a journal, newest first, with a search at the top.
 * Tapping one opens the journal turned to that page, to flip on from there.
 */
export function JournalPastPages({ journalId, pages }: { journalId: string; pages: PastPage[] }) {
  const [search, setSearch] = useState("");
  const wanted = search.trim();
  const results = searchJournalPages(pages, search);

  return (
    <div className="flex flex-col gap-3">
      <label className="flex items-center gap-2 rounded-full border border-amber-900/10 bg-white/55 px-3 py-1.5 text-sm focus-within:border-amber-900/30">
        <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <input
          type="search"
          aria-label="Search pages"
          placeholder="Search past pages"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") setSearch("");
          }}
          className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground/70"
        />
      </label>

      {pages.length === 0 && <p className="px-3 text-sm text-muted-foreground">No past pages yet.</p>}

      {wanted && results.length === 0 && (
        <p className="px-3 text-sm text-muted-foreground">No pages mention “{wanted}”.</p>
      )}

      <ul aria-label={wanted ? "Search results" : "Past pages"} className="flex flex-col gap-1.5">
        {wanted
          ? results.map((result) => (
              <li key={result.id}>
                <Link href={dashboardRoutes.journals(journalId, result.id)} className={ROW_CLASS}>
                  <span className={DATE_CLASS}>{pages.find((page) => page.id === result.id)!.date}</span>
                  <span className="block text-sm wrap-anywhere">
                    {result.snippet.before}
                    {result.snippet.match && (
                      <mark className="rounded-sm bg-amber-200/80 px-0.5 text-foreground">{result.snippet.match}</mark>
                    )}
                    {result.snippet.after}
                  </span>
                </Link>
              </li>
            ))
          : pages.map((page) => {
              const firstLine = pageFirstLine(page.content, page.promptText);
              return (
                <li key={page.id}>
                  <Link href={dashboardRoutes.journals(journalId, page.id)} className={ROW_CLASS}>
                    <span className={DATE_CLASS}>{page.date}</span>
                    <span className={`block truncate text-sm ${firstLine ? "" : "text-muted-foreground italic"}`}>
                      {firstLine || "Blank page"}
                    </span>
                  </Link>
                </li>
              );
            })}
      </ul>
    </div>
  );
}
