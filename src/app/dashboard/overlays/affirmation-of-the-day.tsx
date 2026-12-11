"use client";

import { useState } from "react";
import { Check, Pin, Shuffle, X } from "lucide-react";
import { KEEP_AFFIRMATION_FOR, KEEP_AFFIRMATION_LABELS, SetTodayAffirmationSchema } from "@/lib/affirmation-schemas";
import { pickAnother } from "./dopamine-menu-list";
import { AFFIRMATION_GLASS_CLASS, AFFIRMATION_LABEL_CLASS } from "./affirmation-styles";
import { useTodayAffirmationSaves } from "./use-affirmation-saves";

type Affirmation = { id: string; text: string };

// In the card's own colour rather than the usual grey icons, which look
// muddy on the pink.
const quietIconClass = "inline-flex rounded-full p-1.5 opacity-70 transition hover:bg-white/50 hover:opacity-100";

// The glass card the affirmation sits on, the same while reading and editing.
const heroClass = `${AFFIRMATION_GLASS_CLASS} flex flex-col items-center gap-2 px-5 pt-5 pb-3 text-center`;
const affirmationTextClass = "text-center font-handwritten leading-[1.35]";

/**
 * Smaller for longer ones, and a size smaller again on short windows, so
 * today's card leaves the list room below it.
 */
export function affirmationTextSize(text: string | null) {
  const length = text?.length ?? 0;
  if (length <= 24) return "text-4xl [@media(max-height:760px)]:text-3xl";
  if (length <= 40) return "text-3xl [@media(max-height:760px)]:text-2xl";
  return "text-2xl [@media(max-height:760px)]:text-xl";
}

/**
 * Today's affirmation, big, at the top of the Affirmations card. Click it to
 * rewrite it in place and pick how long to keep it (small chips under the
 * box); until then the day's pick from the list shows, and the shuffle icon
 * picks another on the spot, never the one already showing. A kept one is
 * "pinned", and Unpin goes back to daily picks early.
 */
export function AffirmationOfTheDay({
  text,
  pinnedLabel,
  list,
}: {
  /** null when there's nothing to show yet. */
  text: string | null;
  /** Set only while a chosen affirmation is kept, e.g. "Pinned through Dec 3". */
  pinnedLabel: string | null;
  /** The user's list, for the shuffle. */
  list: Affirmation[];
}) {
  const [editing, setEditing] = useState(false);
  const [shownText, setShownText] = useState(text);
  const { pin, unpin } = useTodayAffirmationSaves();

  // Shows at once and saves in the background (useTodayAffirmationSaves).
  function save(formData: FormData) {
    const checked = SetTodayAffirmationSchema.safeParse({ text: formData.get("text"), keepFor: formData.get("keepFor") });
    if (checked.success) pin(checked.data.text, checked.data.keepFor);
    setEditing(false);
  }

  function shuffle() {
    const shownId = list.find((affirmation) => affirmation.text === shownText)?.id ?? null;
    setShownText(pickAnother(list, shownId)?.text ?? shownText);
  }
  const canShuffle = list.some((affirmation) => affirmation.text !== shownText);

  if (editing) {
    return (
      <form action={save} className={`${heroClass} gap-4`}>
        <span className={AFFIRMATION_LABEL_CLASS}>Today</span>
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
          className={`field-sizing-content w-full resize-none rounded-2xl bg-white/55 px-3 py-3 outline-none placeholder:text-current/40 focus-visible:ring-2 focus-visible:ring-current/30 ${affirmationTextClass} ${affirmationTextSize(shownText)}`}
        />
        <fieldset className="flex flex-wrap justify-center gap-1.5 text-xs font-medium">
          <legend className="sr-only">Keep it</legend>
          {KEEP_AFFIRMATION_FOR.map((choice) => (
            <label
              key={choice}
              className="cursor-pointer rounded-full bg-white/45 px-3 py-1 ring-1 ring-white/80 transition hover:bg-white/75 has-checked:bg-[#6e1f45] has-checked:text-white has-checked:ring-[#6e1f45] has-focus-visible:ring-2 has-focus-visible:ring-current/40"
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
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setEditing(false)}
            aria-label="Cancel"
            title="Cancel"
            className={quietIconClass}
          >
            <X className="size-4" aria-hidden />
          </button>
          <button
            type="submit"
            aria-label="Save"
            title="Save"
            className="inline-flex rounded-full bg-[#6e1f45] p-1.5 text-white shadow-sm transition hover:bg-[#8a2a58]"
          >
            <Check className="size-4" aria-hidden />
          </button>
        </div>
      </form>
    );
  }

  return (
    <section aria-labelledby="todays-affirmation" className={heroClass}>
      <h3 id="todays-affirmation" className={AFFIRMATION_LABEL_CLASS}>
        Today
      </h3>
      <button
        type="button"
        onClick={() => setEditing(true)}
        aria-label="Edit today's affirmation"
        title="Click to rewrite it"
        className={`w-full cursor-text rounded-2xl px-3 py-3 wrap-anywhere transition hover:bg-white/35 ${affirmationTextClass} ${affirmationTextSize(shownText)} ${shownText ? "" : "opacity-55"}`}
      >
        {shownText ?? "Write one for today"}
      </button>
      {/* Always this tall, so shuffling or keeping one doesn't make the card jump. */}
      <div className="flex min-h-7 items-center justify-center">
        {pinnedLabel ? (
          <div className="flex items-center gap-2 text-xs font-medium">
            <span className="flex items-center gap-1 opacity-80">
              <Pin className="size-3.5" aria-hidden />
              {pinnedLabel}
            </span>
            <button
              type="button"
              onClick={unpin}
              title="Go back to a daily pick from your list"
              className="rounded-full bg-white/45 px-2.5 py-0.5 ring-1 ring-white/80 transition hover:bg-white/75"
            >
              Unpin
            </button>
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
      </div>
    </section>
  );
}
