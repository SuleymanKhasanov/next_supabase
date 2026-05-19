import "server-only";
import { createClient } from "@/lib/supabase/server";

export type DashboardStats = {
  revenuePaid: number;
  outstanding: number;
  overdueCount: number;
  draftCount: number;
  invoicesTotal: number;
  ordersTotal: number;
  ordersPending: number;
  ordersDelivered: number;
  itemsShipped: number;
};

export async function getDashboardStats(): Promise<DashboardStats> {
  const supabase = await createClient();

  const [{ data: invoices }, { data: orders }] = await Promise.all([
    supabase.from("invoices").select("total,status"),
    supabase.from("orders").select("total,items_count,status"),
  ]);

  const inv = invoices ?? [];
  const ord = orders ?? [];

  const sum = <T>(rows: T[], pick: (r: T) => number | null | undefined) =>
    rows.reduce((acc, r) => acc + Number(pick(r) ?? 0), 0);

  const revenuePaid = sum(inv.filter((r) => r.status === "paid"), (r) => r.total);
  const outstanding = sum(
    inv.filter((r) => r.status === "sent" || r.status === "overdue"),
    (r) => r.total,
  );
  const overdueCount = inv.filter((r) => r.status === "overdue").length;
  const draftCount = inv.filter((r) => r.status === "draft").length;

  const ordersPending = ord.filter(
    (r) => r.status === "pending" || r.status === "confirmed" || r.status === "processing",
  ).length;
  const ordersDelivered = ord.filter((r) => r.status === "delivered").length;
  const itemsShipped = sum(
    ord.filter((r) => r.status === "delivered"),
    (r) => r.items_count,
  );

  return {
    revenuePaid,
    outstanding,
    overdueCount,
    draftCount,
    invoicesTotal: inv.length,
    ordersTotal: ord.length,
    ordersPending,
    ordersDelivered,
    itemsShipped,
  };
}
