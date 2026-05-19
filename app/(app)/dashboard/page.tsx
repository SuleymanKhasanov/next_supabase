import Link from "next/link";
import {
  BanknoteArrowDown,
  Clock,
  FileText,
  Package,
  Truck,
  Wallet,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { KpiCard } from "@/components/dashboard/KpiCard";
import { listViews } from "@/lib/views/server";
import { getDashboardStats } from "@/lib/dashboard/stats";
import type { SavedView } from "@/lib/grid/types";
import type { TableKey } from "@/lib/db/types";

export const dynamic = "force-dynamic";

const TABLES: { key: TableKey; label: string; description: string }[] = [
  { key: "invoices", label: "Invoices", description: "Billing records across all customers." },
  { key: "orders", label: "Orders", description: "Customer orders and fulfilment status." },
];

const currency = (n: number) =>
  n.toLocaleString(undefined, { style: "currency", currency: "EUR", maximumFractionDigits: 0 });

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
  const [invoiceViews, orderViews, stats] = await Promise.all([
    listViews("invoices"),
    listViews("orders"),
    getDashboardStats(),
  ]);
  const viewsByTable: Record<TableKey, SavedView[]> = {
    invoices: invoiceViews,
    orders: orderViews,
  };

  return (
    <div className="mx-auto max-w-screen-2xl p-6 space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          Overview of your invoices and orders. Jump into a table or open a saved view.
        </p>
      </div>

      {/* KPI strip */}
      <section className="grid gap-3 grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
        <KpiCard
          label="Revenue (paid)"
          value={currency(stats.revenuePaid)}
          hint={`${stats.invoicesTotal} invoices total`}
          Icon={Wallet}
        />
        <KpiCard
          label="Outstanding"
          value={currency(stats.outstanding)}
          hint="sent + overdue"
          Icon={BanknoteArrowDown}
        />
        <KpiCard
          label="Overdue"
          value={String(stats.overdueCount)}
          hint="invoices past due date"
          Icon={Clock}
        />
        <KpiCard
          label="Drafts"
          value={String(stats.draftCount)}
          hint="invoices not yet sent"
          Icon={FileText}
        />
        <KpiCard
          label="Orders in progress"
          value={String(stats.ordersPending)}
          hint={`${stats.ordersTotal} orders total`}
          Icon={Package}
        />
        <KpiCard
          label="Items shipped"
          value={stats.itemsShipped.toLocaleString()}
          hint={`${stats.ordersDelivered} delivered`}
          Icon={Truck}
        />
      </section>

      {/* Saved views per table */}
      <section className="space-y-3">
        <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
          Tables
        </h2>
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
      </section>
    </div>
  );
}
