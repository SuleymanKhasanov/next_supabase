import { GridPageClient } from "@/components/grid/GridPageClient";
import { listViews, pickInitialView } from "@/lib/views/server";

export const dynamic = "force-dynamic";

export default async function InvoicesPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const { view: viewParam } = await searchParams;
  const views = await listViews("invoices");
  const initialView = pickInitialView(views, viewParam ?? null);
  return (
    <GridPageClient
      tableKey="invoices"
      initialViews={views}
      initialViewId={initialView?.id ?? null}
    />
  );
}
