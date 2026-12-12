"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { dashboardRoutes } from "@/lib/dashboard-routes";
import { intentionsQuery, intentionWeeksQuery, type StoredIntention } from "@/lib/intentions-store";
import { findListNeighbors } from "@/lib/list-neighbors";
import { showAddress } from "../browser-link";
import { useClosePanel } from "../panel-sheet";
import { PanelLoading } from "../panel-loading";
import { IntentionForm } from "./intention-form";
import { IntentionEditDeleteButtons, IntentionRow } from "./intention-row";
import { PopupListNavigation } from "./popup-list-navigation";
import { useIntentionSaves } from "./use-intention-saves";

type Saves = ReturnType<typeof useIntentionSaves>;

/**
 * The Intentions popup, drawn from the browser's store (filled in with the
 * dashboard). The list, an intention's own screen and its edit form are
 * picked by the address (?view=detail|edit&id=), so moving between them
 * needs no server trip.
 */
export function IntentionsView() {
  const search = useSearchParams();
  const { data: intentions } = useQuery(intentionsQuery);
  const saves = useIntentionSaves();
  if (!intentions) return <PanelLoading />;

  const view = search.get("view");
  const intention = intentions.find((one) => one.id === search.get("id"));
  if (view === "edit") return intention && !intention.isSystem ? <EditIntention intention={intention} saves={saves} /> : null;
  if (view === "detail") return intention ? <IntentionDetail intention={intention} intentions={intentions} saves={saves} /> : null;
  return <IntentionsList intentions={intentions} saves={saves} />;
}

function IntentionsList({ intentions, saves }: { intentions: StoredIntention[]; saves: Saves }) {
  return (
    <div className="flex flex-col gap-6">
      <ul className="flex flex-col gap-2">
        {intentions.length === 0 && (
          <p className="text-sm text-muted-foreground">No intentions yet — add one below.</p>
        )}
        {intentions.map(({ id, name, color, isSystem }) => (
          <IntentionRow
            key={id}
            intention={{ id, name, color, isSystem }}
            recolorAction={async (intentionId, colorKey) => saves.recolor(intentionId, colorKey || null)}
            deleteAction={async (intentionId) => saves.remove(intentionId)}
          />
        ))}
      </ul>

      <IntentionForm onSave={saves.add} heading="New intention" submitLabel="Add intention" />
    </div>
  );
}

function IntentionDetail({
  intention,
  intentions,
  saves,
}: {
  intention: StoredIntention;
  intentions: StoredIntention[];
  saves: Saves;
}) {
  // Event saves change these, so they're loaded again on each opening.
  const { data: weeks } = useQuery({ ...intentionWeeksQuery(intention.id), refetchOnMount: "always" });
  const { previous, next } = findListNeighbors(intentions, intention.id);
  const maxCount = Math.max(1, ...(weeks ?? []));

  return (
    <div className="flex flex-col gap-6">
      <PopupListNavigation
        back={{ href: dashboardRoutes.intentions(), label: "All intentions" }}
        previous={previous && { href: dashboardRoutes.intention(previous.id), label: previous.name }}
        next={next && { href: dashboardRoutes.intention(next.id), label: next.name }}
      />
      <h2 className="text-lg font-semibold">{intention.name}</h2>

      {!intention.isSystem && (
        <IntentionEditDeleteButtons
          intentionId={intention.id}
          deleteAction={async () => {
            saves.remove(intention.id);
            showAddress(dashboardRoutes.intentions());
          }}
        />
      )}

      <div>
        <h3 className="text-sm font-medium text-muted-foreground">Last 8 weeks</h3>
        <div className="mt-2 flex h-20 items-end gap-1.5" aria-busy={!weeks}>
          {weeks?.map((count, i) => (
            <div
              key={i}
              className="flex-1 rounded-t bg-primary"
              style={{
                height: `${(count / maxCount) * 100}%`,
                minHeight: count > 0 ? 4 : 1,
              }}
              title={`${count} event${count === 1 ? "" : "s"}`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function EditIntention({ intention, saves }: { intention: StoredIntention; saves: Saves }) {
  const closePanel = useClosePanel();
  // What it opened with: the save changes the store before the popup closes.
  const [initialValues] = useState(intention);
  return (
    <IntentionForm
      onSave={(details) => {
        saves.edit(intention.id, details);
        closePanel();
      }}
      heading="Edit intention"
      submitLabel="Save"
      initialValues={initialValues}
    />
  );
}
