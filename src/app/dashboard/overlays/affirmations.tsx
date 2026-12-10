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
import { getTodayAffirmation, pinnedAffirmationLabel } from "@/lib/affirmations";

export async function AffirmationsView() {
  const userId = await getCurrentUserId();
  // The list doesn't need the timezone, so it loads while the timezone does.
  const [{ today, timeZone }, affirmations] = await Promise.all([
    storedTimezone(userId).then(async (timeZone) => ({
      timeZone,
      today: await getTodayAffirmation(db, userId, timeZone),
    })),
    storedAffirmations(userId),
  ]);
  const list = affirmations.map(({ id, text }) => ({ id, text }));

  return (
    <div className="flex flex-col gap-6 sm:min-h-0 sm:flex-1 [@media(max-height:760px)]:gap-3">
      {/* Left-aligned, so it sits beside the orchid instead of under its petals. */}
      <h2 className="pl-1 font-handwritten text-4xl [@media(max-height:760px)]:text-3xl">Affirmations</h2>

      <AffirmationOfTheDay
        // A fresh one after a save, so it shows the new text, not the old shuffle.
        key={today?.text ?? ""}
        text={today?.text ?? null}
        pinnedLabel={today?.isOverride ? pinnedAffirmationLabel(today.keepUntil, timeZone) : null}
        list={list}
      />

      {/* On bigger screens a long list scrolls inside its card, which
          shrinks to fit the popup (phones scroll the whole popup). The
          rows fade out at the card's bottom edge. */}
      <section
        aria-labelledby="affirmations-list"
        className={`${AFFIRMATION_GLASS_CLASS} flex flex-col px-5 pt-4 pb-3 sm:min-h-28`}
      >
        <h3 id="affirmations-list" className={`text-center ${AFFIRMATION_LABEL_CLASS}`}>
          Your list
        </h3>
        <div className="sm:-mx-3 sm:min-h-0 sm:overflow-y-auto sm:overscroll-contain sm:pb-6 sm:[scrollbar-gutter:stable_both-edges] sm:[mask-image:linear-gradient(to_bottom,black_calc(100%-1.5rem),transparent)]">
          <AffirmationsList
            items={list}
            addAction={addAffirmationAction}
            editTextAction={updateAffirmationTextAction}
            deleteAction={deleteAffirmationAction}
          />
        </div>
      </section>
    </div>
  );
}
