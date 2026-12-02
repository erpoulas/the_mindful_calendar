"use client";

import { useState } from "react";
import { Check, Shuffle, X } from "lucide-react";
import { clearTodayAffirmationAction, setTodayAffirmationAction } from "@/app/actions/affirmations";
import { KEEP_AFFIRMATION_FOR, KEEP_AFFIRMATION_LABELS } from "@/lib/affirmation-schemas";
import { pickAnother } from "./dopamine-menu-list";

type Affirmation = { id: string; text: string };

// In the card's own colour rather than the usual grey icons, which look
// muddy on the pink.
const quietIconClass = "inline-flex rounded-full p-1.5 opacity-70 hover:bg-white/40 hover:opacity-100";

/**
 * Today's affirmation, big, at the top of the Affirmations card. Click it to
 * rewrite it in place and pick how long to keep it (small chips under the
 * box); until then a random one from the list shows, and the shuffle icon
 * picks another on the spot, never the one already showing. A kept one can
 * be ended early with "back to random".
 */
export function AffirmationOfTheDay({
  text,
  keptUntilLabel,
  list,
}: {
  /** null when there's nothing to show yet. */
  text: string | null;
  /** Set only while a chosen affirmation is kept, e.g. "Until Dec 3". */
  keptUntilLabel: string | null;
  /** The user's list, for the shuffle. */
  list: Affirmation[];
}) {
  const [editing, setEditing] = useState(false);
  const [shownText, setShownText] = useState(text);

  async function save(formData: FormData) {
    await setTodayAffirmationAction(formData);
    setEditing(false);
  }

  function shuffle() {
    const shownId = list.find((affirmation) => affirmation.text === shownText)?.id ?? null;
    setShownText(pickAnother(list, shownId)?.text ?? shownText);
  }
  const canShuffle = list.some((affirmation) => affirmation.text !== shownText);

  if (editing) {
    return (
      <form action={save} className="flex flex-col items-center gap-3">
        <textarea
          name="text"
          aria-label="Today's affirmation"
          defaultValue={shownText ?? ""}
          placeholder="Today, I..."
          required
          autoFocus
          onFocus={(event) => event.currentTarget.select()}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              // Enter saves; an affirmation is one thought, not paragraphs.
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            } else if (event.key === "Escape") {
              // Keep Escape from also closing the popup.
              event.stopPropagation();
              setEditing(false);
            }
          }}
          className="field-sizing-content w-full resize-none rounded-xl bg-white/50 px-3 py-2 text-center font-handwritten text-3xl leading-snug outline-none placeholder:text-current/40 focus-visible:ring-2 focus-visible:ring-current/30"
        />
        <fieldset className="flex flex-wrap justify-center gap-1 text-xs">
          <legend className="sr-only">Keep it</legend>
          {KEEP_AFFIRMATION_FOR.map((choice) => (
            <label
              key={choice}
              className="cursor-pointer rounded-full border border-current/40 px-2.5 py-0.5 hover:bg-current/10 has-checked:bg-current/15 has-focus-visible:ring-2 has-focus-visible:ring-current/30"
            >
              <input
                type="radio"
                name="keepFor"
                value={choice}
                defaultChecked={choice === "today"}
                className="sr-only"
              />
              {KEEP_AFFIRMATION_LABELS[choice]}
            </label>
          ))}
        </fieldset>
        <div className="flex gap-1">
          <button type="submit" aria-label="Save" title="Save" className={quietIconClass}>
            <Check className="size-4" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => setEditing(false)}
            aria-label="Cancel"
            title="Cancel"
            className={quietIconClass}
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>
      </form>
    );
  }

  return (
    <section className="flex flex-col items-center gap-1 text-center">
      <button
        type="button"
        onClick={() => setEditing(true)}
        aria-label="Edit today's affirmation"
        title="Click to rewrite it"
        className="w-full cursor-text rounded-xl px-2 py-1 font-handwritten text-3xl leading-snug wrap-anywhere hover:bg-white/30"
      >
        {shownText ?? "Write one for today"}
      </button>
      {keptUntilLabel ? (
        <div className="flex items-center gap-1 text-xs opacity-80">
          <span>{keptUntilLabel}</span>
          <span aria-hidden>·</span>
          <form action={clearTodayAffirmationAction}>
            <button type="submit" className="underline-offset-2 hover:underline">
              back to random
            </button>
          </form>
        </div>
      ) : (
        canShuffle && (
          <button
            type="button"
            onClick={shuffle}
            aria-label="Show a different one"
            title="Show a different one"
            className={quietIconClass}
          >
            <Shuffle className="size-4" aria-hidden />
          </button>
        )
      )}
    </section>
  );
}
