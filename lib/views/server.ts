import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { TableKey } from "@/lib/db/types";
import type { SavedView, CanonicalGridState } from "@/lib/grid/types";

export async function listViews(tableKey: TableKey): Promise<SavedView[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("views")
    .select("id,name,table_key,state,is_default,updated_at")
    .eq("table_key", tableKey)
    .order("name", { ascending: true });
  if (error) {
    console.error("[listViews]", {
      tableKey,
      message: error.message,
      details: error.details,
      hint: error.hint,
      code: error.code,
    });
    return [];
  }
  return (data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    table_key: row.table_key as TableKey,
    state: row.state as unknown as CanonicalGridState,
    is_default: row.is_default,
    updated_at: row.updated_at,
  }));
}

export function pickInitialView(views: SavedView[], requestedId?: string | null): SavedView | null {
  if (requestedId) {
    const found = views.find((v) => v.id === requestedId);
    if (found) return found;
  }
  return views.find((v) => v.is_default) ?? null;
}
