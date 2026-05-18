import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { TableKey } from "@/lib/db/types";

const tableKeySchema = z.enum(["invoices", "orders"]);

const stateSchema = z.object({
  columnState: z.array(z.record(z.string(), z.any())),
  filterModel: z.record(z.string(), z.any()),
});

const createSchema = z.object({
  table_key: tableKeySchema,
  name: z.string().trim().min(1).max(80),
  state: stateSchema,
  is_default: z.boolean().optional(),
});

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const tableKey = request.nextUrl.searchParams.get("table_key");
  let query = supabase
    .from("views")
    .select("id,name,table_key,state,is_default,updated_at")
    .order("name", { ascending: true });
  if (tableKey) {
    const parsed = tableKeySchema.safeParse(tableKey);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid table_key" }, { status: 400 });
    }
    query = query.eq("table_key", parsed.data);
  }

  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ views: data ?? [] });
}

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let body: z.infer<typeof createSchema>;
  try {
    body = createSchema.parse(await request.json());
  } catch (err) {
    return NextResponse.json({ error: "Invalid body", details: String(err) }, { status: 400 });
  }

  const insert = {
    user_id: user.id,
    table_key: body.table_key as TableKey,
    name: body.name,
    state: body.state,
    is_default: body.is_default ?? false,
  };

  const { data, error } = await supabase
    .from("views")
    .insert(insert)
    .select("id,name,table_key,state,is_default,updated_at")
    .single();

  if (error) {
    const status = error.code === "23505" ? 409 : 500;
    return NextResponse.json({ error: error.message }, { status });
  }

  if (body.is_default) {
    await supabase.rpc("set_default_view", { p_view_id: data.id });
  }

  return NextResponse.json({ view: data }, { status: 201 });
}
