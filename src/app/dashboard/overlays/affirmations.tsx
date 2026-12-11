"use client";

import { useQuery } from "@tanstack/react-query";
import { affirmationsQuery, todayAffirmation } from "@/lib/affirmations-store";
import { PanelLoading } from "../panel-loading";
import { AffirmationOfTheDay } from "./affirmation-of-the-day";
import { AffirmationsList } from "./affirmations-list";
import { AFFIRMATION_GLASS_CLASS, AFFIRMATION_LABEL_CLASS } from "./affirmation-styles";

/** The Affirmations popup, drawn from the browser's store (filled in with the dashboard). */
export function AffirmationsView() {
  const { data: board } = useQuery(affirmationsQuery);
  if (!board) return <PanelLoading />;
  const today = todayAffirmation(board);

  return (
    <div className="flex flex-col gap-6 [@media(max-height:760px)]:gap-3">
      <AffirmationOfTheDay
        // A fresh one after a save, so it shows the new text, not the old shuffle.
        key={today.text ?? ""}
        text={today.text}
        pinnedLabel={today.pinnedLabel}
        list={board.items}
      />

      {/* Grows with the list; the whole card scrolls to reach the end. */}
      <section
        aria-labelledby="affirmations-list"
        className={`${AFFIRMATION_GLASS_CLASS} flex flex-col px-5 pt-4 pb-3`}
      >
        <h3 id="affirmations-list" className={`text-center ${AFFIRMATION_LABEL_CLASS}`}>
          Your list
        </h3>
        <AffirmationsList items={board.items} />
      </section>
    </div>
  );
}
