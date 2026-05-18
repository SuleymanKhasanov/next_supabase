import type { TableKey } from "@/lib/db/types";
import type { CanonicalGridState, SavedView } from "@/lib/grid/types";

async function asJson<T>(res: Response): Promise<T> {
  if (res.status === 401) {
    window.location.assign("/login");
    throw new Error("unauthorized");
  }
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `Request failed: ${res.status}`);
  }
  return (await res.json()) as T;
}

export async function listViews(tableKey: TableKey): Promise<SavedView[]> {
  const res = await fetch(`/api/views?table_key=${tableKey}`, { cache: "no-store" });
  const { views } = await asJson<{ views: SavedView[] }>(res);
  return views;
}

export async function createView(input: {
  table_key: TableKey;
  name: string;
  state: CanonicalGridState;
  is_default?: boolean;
}): Promise<SavedView> {
  const res = await fetch("/api/views", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const { view } = await asJson<{ view: SavedView }>(res);
  return view;
}

export async function updateView(
  id: string,
  input: { name?: string; state?: CanonicalGridState; is_default?: boolean },
): Promise<SavedView> {
  const res = await fetch(`/api/views/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const { view } = await asJson<{ view: SavedView }>(res);
  return view;
}

export async function deleteView(id: string): Promise<void> {
  const res = await fetch(`/api/views/${id}`, { method: "DELETE" });
  await asJson<{ ok: true }>(res);
}
