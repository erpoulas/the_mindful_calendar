import { stringParam } from "@/lib/dashboard-routes";
import { AllJournalsView, JournalPastPagesView, JournalsView } from "../../overlays/journals";

export default async function JournalsPanel({ searchParams }: PageProps<"/dashboard/journals">) {
  const query = await searchParams;
  const id = stringParam(query.id);
  if (stringParam(query.view) === "all") return <AllJournalsView />;
  if (stringParam(query.view) === "past" && id) return <JournalPastPagesView journalId={id} />;
  return <JournalsView activeId={id} pageId={stringParam(query.page)} />;
}
