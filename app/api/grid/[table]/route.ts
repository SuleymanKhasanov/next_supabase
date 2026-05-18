import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { applyGridQuery } from "@/lib/grid/supabase-query";
import { getColumnMap } from "@/lib/grid/columns";
import type { TableKey } from "@/lib/db/types";

const TABLES = new Set<TableKey>(["invoices", "orders"]);

const sortItemSchema = z.object({
  colId: z.string().min(1).max(64),
  sort: z.enum(["asc", "desc"]),
});

const requestSchema = z.object({
  startRow: z.number().int().min(0),
  endRow: z.number().int().min(0),
  sortModel: z.array(sortItemSchema).max(8),
  filterModel: z.record(z.string(), z.any()).default({}),
});

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ table: string }> },
) {
  const { table } = await params;
  if (!TABLES.has(table as TableKey)) {
    return NextResponse.json({ error: "Unknown table" }, { status: 404 });
  }
  const tableKey = table as TableKey;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: z.infer<typeof requestSchema>;
  try {
    body = requestSchema.parse(await request.json());
  } catch (err) {
    return NextResponse.json({ error: "Invalid request", details: String(err) }, { status: 400 });
  }

  const columnMap = getColumnMap(tableKey);
  const isFirstBlock = body.startRow === 0;

  // Cast for type-safety — our QB structural type lines up with PostgrestFilterBuilder.
  const initial = supabase
    .from(tableKey)
    .select("*", { count: isFirstBlock ? "exact" : undefined }) as unknown as Parameters<typeof applyGridQuery>[0];

  const { qb, pageSize } = applyGridQuery(initial, body, columnMap);

  const { data, error, count } = (await (qb as unknown as PromiseLike<{
    data: unknown[] | null;
    error: { message: string } | null;
    count: number | null;
  }>));

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const rows = data ?? [];
  let lastRow: number | null = null;
  if (isFirstBlock && typeof count === "number") {
    lastRow = count;
  } else if (rows.length < pageSize) {
    lastRow = body.startRow + rows.length;
  }

  return NextResponse.json({ rows, lastRow });
}
