import type { TableKey } from "@/lib/db/types";
import type { GridFetchRequest, GridFetchResponse } from "./types";

export function buildFetchRows<TRow>(
  tableKey: TableKey,
): (req: GridFetchRequest, signal: AbortSignal) => Promise<GridFetchResponse<TRow>> {
  return async (req, signal) => {
    const res = await fetch(`/api/grid/${tableKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req),
      signal,
    });
    if (res.status === 401) {
      window.location.assign(`/login?redirect=${encodeURIComponent(window.location.pathname)}`);
      throw new Error("unauthorized");
    }
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Grid fetch failed (${res.status}): ${text}`);
    }
    return (await res.json()) as GridFetchResponse<TRow>;
  };
}
