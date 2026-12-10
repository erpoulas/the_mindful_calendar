import { stringParam } from "@/lib/dashboard-routes";
import { AllQuickListsView, QuickListsView } from "../../overlays/quick-lists";

export default async function QuickListsPanel({ searchParams }: PageProps<"/dashboard/quick-lists">) {
  const query = await searchParams;
  if (stringParam(query.view) === "all") return <AllQuickListsView />;
  return <QuickListsView activeId={stringParam(query.id)} />;
}
