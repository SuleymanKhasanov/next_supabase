import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/db/types";

type ViewUpdate = Database["public"]["Tables"]["views"]["Update"];

const stateSchema = z.object({
  columnState: z.array(z.record(z.string(), z.any())),
  filterModel: z.record(z.string(), z.any()),
});

const patchSchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    state: stateSchema.optional(),
    is_default: z.boolean().optional(),
  })
  .refine((v) => v.name !== undefined || v.state !== undefined || v.is_default !== undefined, {
    message: "Nothing to update",
  });

async function requireUser() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return { supabase, user };
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const { supabase, user } = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let body: z.infer<typeof patchSchema>;
  try {
    body = patchSchema.parse(await request.json());
  } catch (err) {
    return NextResponse.json({ error: "Invalid body", details: String(err) }, { status: 400 });
  }

  const update: ViewUpdate = {};
  if (body.name !== undefined) update.name = body.name;
  if (body.state !== undefined) update.state = body.state;
  // is_default is handled via RPC after main update.

  if (Object.keys(update).length > 0) {
    const { error } = await supabase.from("views").update(update).eq("id", id);
    if (error) {
      const status = error.code === "23505" ? 409 : 500;
      return NextResponse.json({ error: error.message }, { status });
    }
  }

  if (body.is_default === true) {
    const { error } = await supabase.rpc("set_default_view", { p_view_id: id });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  } else if (body.is_default === false) {
    const { error } = await supabase.from("views").update({ is_default: false }).eq("id", id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const { data, error } = await supabase
    .from("views")
    .select("id,name,table_key,state,is_default,updated_at")
    .eq("id", id)
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 404 });
  return NextResponse.json({ view: data });
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const { supabase, user } = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { error } = await supabase.from("views").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
