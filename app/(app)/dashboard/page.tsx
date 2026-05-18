import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { listViews } from "@/lib/views/server";
import type { SavedView } from "@/lib/grid/types";
import type { TableKey } from "@/lib/db/types";

export const dynamic = "force-dynamic";

const TABLES: { key: TableKey; label: string; description: string }[] = [
  { key: "invoices", label: "Invoices", description: "Billing records across all customers." },
  { key: "orders", label: "Orders", description: "Customer orders and fulfilment status." },
];

function ViewLink({ view, href }: { view: SavedView; href: string }) {
  return (
    <Link
      key={view.id}
      href={href}
      className="flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm hover:bg-accent"
    >
      <span className="truncate">{view.name}</span>
      {view.is_default && (
        <Badge variant="secondary" className="text-[10px]">
          default
        </Badge>
      )}
    </Link>
  );
}

export default async function DashboardPage() {
  const [invoiceViews, orderViews] = await Promise.all([listViews("invoices"), listViews("orders")]);
  const viewsByTable: Record<TableKey, SavedView[]> = {
    invoices: invoiceViews,
    orders: orderViews,
  };

  return (
    <div className="mx-auto max-w-screen-2xl p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          Jump into a table or pick a saved view to apply on entry.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {TABLES.map(({ key, label, description }) => {
          const views = viewsByTable[key];
          return (
            <Card key={key}>
              <CardHeader>
                <CardTitle>
                  <Link href={`/${key}`} className="hover:underline">
                    {label}
                  </Link>
                </CardTitle>
                <CardDescription>{description}</CardDescription>
              </CardHeader>
              <CardContent>
                {views.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No saved views yet.{" "}
                    <Link href={`/${key}`} className="underline text-foreground">
                      Open {label.toLowerCase()}
                    </Link>{" "}
                    and save your first one.
                  </p>
                ) : (
                  <div className="grid gap-2">
                    {views.map((v) => (
                      <ViewLink key={v.id} view={v} href={`/${key}?view=${v.id}`} />
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
