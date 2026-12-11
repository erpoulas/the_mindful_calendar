"use client";

import Link from "next/link";
import { useOptimistic, useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { ConfirmSubmitButton } from "@/components/confirm-submit-button";
import { buttonVariants } from "@/components/ui/button";
import { dashboardRoutes } from "@/lib/dashboard-routes";
import { findIntentionColor } from "@/lib/intention-colors";
import { ColorSwatches } from "./intention-form";
import { saveInBackground } from "./use-optimistic-list";

/**
 * One intention on the intentions list. Its color dot opens the swatches and
 * recolors it with one click; Edit renames it and Delete removes it. Color
 * and delete show at once and save in the background. The built-in Journal
 * intention can only change color: journal entries depend on it.
 */
export function IntentionRow({
  intention,
  recolorAction,
  deleteAction,
}: {
  intention: { id: string; name: string; color: string | null; isSystem: boolean };
  /** colorKey is "" for no color. */
  recolorAction: (intentionId: string, colorKey: string) => Promise<void>;
  deleteAction: (intentionId: string) => Promise<void>;
}) {
  const { id, name, isSystem } = intention;
  const [shownColor, showColor] = useOptimistic(intention.color);
  const [isDeleted, markDeleted] = useOptimistic(false);
  const [pickingColor, setPickingColor] = useState(false);
  const color = findIntentionColor(shownColor);

  if (isDeleted) return null;

  async function recolor(formData: FormData) {
    const colorKey = String(formData.get("color") ?? "");
    showColor(colorKey || null);
    await saveInBackground(() => recolorAction(id, colorKey));
  }

  return (
    <li>
      <div className="flex items-center gap-2 rounded border px-3 py-2 hover:bg-accent">
        <button
          type="button"
          aria-label={`Change ${name}'s color`}
          aria-expanded={pickingColor}
          title={color?.name ?? "No color"}
          onClick={() => setPickingColor((open) => !open)}
          className={`h-3 w-3 shrink-0 rounded-full ${
            color ? "" : "border border-dashed border-muted-foreground"
          }`}
          style={color ? { backgroundColor: color.hex } : undefined}
        />
        {/* prefetch: loads each intention's screen while the list is open. */}
        <Link href={dashboardRoutes.intention(id)} prefetch className="flex-1">
          {name}
        </Link>
        {!isSystem && (
          <IntentionEditDeleteButtons
            intentionId={id}
            deleteAction={async () => {
              markDeleted(true);
              await saveInBackground(() => deleteAction(id));
            }}
          />
        )}
      </div>
      {pickingColor && (
        // Picking a swatch saves straight away; there's no Save button. The
        // swatches close here rather than in recolor(): React holds back
        // plain state changes made during a save until the save finishes.
        <form
          action={recolor}
          onChange={(event) => {
            event.currentTarget.requestSubmit();
            setPickingColor(false);
          }}
          className="mt-2 rounded border p-3"
        >
          <ColorSwatches defaultKey={color?.key ?? ""} />
        </form>
      )}
    </li>
  );
}

// The icons stay small like the other popups' icon buttons; an invisible 8px
// border around each makes the tap area about 44x44px.
const LARGER_TAP_AREA = "relative after:absolute after:-inset-2";

/**
 * An intention's quiet pencil (edit) and trash can (delete, after a
 * confirmation), on its row in the list and on its own screen.
 */
export function IntentionEditDeleteButtons({
  intentionId,
  deleteAction,
}: {
  intentionId: string;
  deleteAction: () => Promise<void>;
}) {
  return (
    // gap-4 so the two tap areas meet without overlapping.
    <div className="flex shrink-0 items-center gap-4">
      <Link
        href={dashboardRoutes.editIntention(intentionId)}
        aria-label="Edit"
        title="Edit"
        className={`${buttonVariants({ variant: "ghost", size: "icon-sm" })} ${LARGER_TAP_AREA}`}
      >
        <Pencil aria-hidden />
      </Link>
      <form action={deleteAction}>
        <ConfirmSubmitButton
          variant="ghost"
          size="icon-sm"
          aria-label="Delete"
          title="Delete"
          className={`text-destructive ${LARGER_TAP_AREA}`}
          confirmMessage="Delete this intention? This can't be undone."
        >
          <Trash2 aria-hidden />
        </ConfirmSubmitButton>
      </form>
    </div>
  );
}
