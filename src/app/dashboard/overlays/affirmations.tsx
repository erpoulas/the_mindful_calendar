import {
  addAffirmationAction,
  deleteAffirmationAction,
  updateAffirmationTextAction,
} from "@/app/actions/affirmations";
import { AffirmationOfTheDay } from "./affirmation-of-the-day";
import { AffirmationsList } from "./affirmations-list";
import { AFFIRMATION_GLASS_CLASS, AFFIRMATION_LABEL_CLASS } from "./affirmation-styles";
import { getCurrentUserId } from "@/lib/auth";
import { storedAffirmations, storedTimezone } from "@/lib/stored-reads";
import { db } from "@/lib/db";
import { getTodayAffirmation } from "@/lib/affirmations";

export async function AffirmationsView() {
  const userId = await getCurrentUserId();
  // The list doesn't need the timezone, so it loads while the timezone does.
  const [today, affirmations] = await Promise.all([
    storedTimezone(userId).then((timeZone) =>
      getTodayAffirmation(db, userId, timeZone),
    ),
    storedAffirmations(userId),
  ]);
  const list = affirmations.map(({ id, text }) => ({ id, text }));

  return (
    <div className="flex flex-col gap-6">
      {/* Left-aligned, so it sits beside the orchid instead of under its petals. */}
      <h2 className="pl-1 font-handwritten text-4xl">Affirmations</h2>

      <AffirmationOfTheDay
        // A fresh one after a save, so it shows the new text, not the old shuffle.
        key={today?.text ?? ""}
        text={today?.text ?? null}
        keptUntilLabel={today?.isOverride ? keptUntilLabel(today.keepUntil) : null}
        list={list}
      />

      <section aria-labelledby="affirmations-list" className={`${AFFIRMATION_GLASS_CLASS} px-5 pt-4 pb-3`}>
        <h3 id="affirmations-list" className={`text-center ${AFFIRMATION_LABEL_CLASS}`}>
          Your list
        </h3>
        <AffirmationsList
          items={list}
          addAction={addAffirmationAction}
          editTextAction={updateAffirmationTextAction}
          deleteAction={deleteAffirmationAction}
        />
      </section>
    </div>
  );
}

/** keepUntil is a calendar day stored as midnight UTC, so read it in UTC. */
function keptUntilLabel(keepUntil: Date | null) {
  if (!keepUntil) return "Until you change it";
  const day = keepUntil.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  return `Until ${day}`;
}
