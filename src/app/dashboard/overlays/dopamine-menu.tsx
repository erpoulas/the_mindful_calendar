"use client";

import { useQuery } from "@tanstack/react-query";
import { scheduleDopamineItemNowAction } from "@/app/actions/schedule-now";
import { dopamineMenuQuery } from "@/lib/dopamine-menu-store";
import { findIntentionColor } from "@/lib/intention-colors";
import { intentionsQuery } from "@/lib/intentions-store";
import { PanelLoading } from "../panel-loading";
import { usePostItSaves } from "../use-post-it-saves";
import { DopamineMenuList, DopaminePick } from "./dopamine-menu-list";
import { useDopamineSaves } from "./use-dopamine-saves";

/** The Dopamine menu popup, drawn from the browser's store (filled in with the dashboard). */
export function DopamineMenuView() {
  const { data: menu } = useQuery(dopamineMenuQuery);
  const { data: intentions } = useQuery(intentionsQuery);
  const saves = useDopamineSaves();
  const postItSaves = usePostItSaves();
  if (!menu || !intentions) return <PanelLoading />;

  return (
    <div className="flex flex-col gap-5">
      <h2 className="text-center font-handwritten text-3xl">Dopamine Menu</h2>

      <DopaminePick
        items={menu.items}
        initialPickId={menu.pickId}
        startNowAction={scheduleDopamineItemNowAction}
        addPostItAction={postItSaves.add}
      />

      <DopamineMenuList
        items={menu.items}
        intentions={intentions.map(({ id, name, color }) => ({
          id,
          name,
          colorHex: findIntentionColor(color)?.hex ?? null,
        }))}
        addAction={saves.add}
        editTextAction={saves.setText}
        deleteAction={saves.remove}
        startNowAction={scheduleDopamineItemNowAction}
        addPostItAction={postItSaves.add}
        setIntentionAction={saves.setIntention}
        setCourseAction={saves.setCourse}
      />
    </div>
  );
}
