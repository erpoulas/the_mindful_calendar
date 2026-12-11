"use client";

import { useQuery } from "@tanstack/react-query";
import { affirmationsQuery, todayAffirmation } from "@/lib/affirmations-store";

/** The sidebar card's affirmation, from the store, so a pin in the popup shows here at once. */
export function TodayAffirmationText() {
  const { data: board } = useQuery(affirmationsQuery);
  const text = board && todayAffirmation(board).text;

  return (
    <p className={`font-handwritten leading-[1.35] wrap-anywhere ${text || !board ? "text-2xl" : "text-xl opacity-70"}`}>
      {board && (text ?? "Write one for today")}
    </p>
  );
}
