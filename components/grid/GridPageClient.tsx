"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { AGGridTable, type AGGridTableHandle } from "./AGGridTable";
import { ViewSelector } from "@/components/views/ViewSelector";
import type { CanonicalGridState, SavedView } from "@/lib/grid/types";
import type { TableKey } from "@/lib/db/types";
import { getColumnDefs, getDefaultColumnState } from "@/lib/grid/column-defs";
import { buildFetchRows } from "@/lib/grid/fetch-rows";
import { canonicalize, isDirty } from "@/lib/grid/dirty-state";

type Props = {
  tableKey: TableKey;
  initialViews: SavedView[];
  initialViewId: string | null;
};

export function GridPageClient({ tableKey, initialViews, initialViewId }: Props) {
  const columnDefs = useMemo(() => getColumnDefs(tableKey), [tableKey]);
  const defaultColumnState = useMemo(() => getDefaultColumnState(tableKey), [tableKey]);
  const fetchRows = useMemo(() => buildFetchRows(tableKey), [tableKey]);

  const [views, setViews] = useState<SavedView[]>(initialViews);
  const [activeViewId, setActiveViewId] = useState<string | null>(initialViewId);
  const [baseline, setBaseline] = useState<CanonicalGridState | null>(null);
  const [currentState, setCurrentState] = useState<CanonicalGridState | null>(null);
  const gridHandleRef = useRef<AGGridTableHandle | null>(null);

  const activeView = views.find((v) => v.id === activeViewId) ?? null;

  const handleStateChange = useCallback(
    (state: CanonicalGridState) => {
      setCurrentState(state);
      if (!baseline) {
        // First emission after hydration — capture as baseline.
        setBaseline(state);
      }
    },
    [baseline],
  );

  const dirty = useMemo(() => {
    if (!baseline || !currentState) return false;
    return isDirty(baseline, currentState);
  }, [baseline, currentState]);

  const applyView = useCallback(
    (view: SavedView | null) => {
      const grid = gridHandleRef.current;
      if (!grid) return;
      if (view) {
        grid.applyState(view.state);
        setBaseline(canonicalize(view.state));
      } else {
        grid.resetToDefault();
        const after = grid.getCanonicalState();
        if (after) setBaseline(canonicalize(after));
      }
    },
    [],
  );

  const handleSelectView = useCallback(
    (viewId: string | null) => {
      setActiveViewId(viewId);
      applyView(views.find((v) => v.id === viewId) ?? null);
      const url = new URL(window.location.href);
      if (viewId) url.searchParams.set("view", viewId);
      else url.searchParams.delete("view");
      window.history.replaceState({}, "", url.toString());
    },
    [applyView, views],
  );

  const handleReset = useCallback(() => {
    setActiveViewId(null);
    applyView(null);
    const url = new URL(window.location.href);
    url.searchParams.delete("view");
    window.history.replaceState({}, "", url.toString());
  }, [applyView]);

  const handleViewsChanged = useCallback(
    (next: SavedView[], nextActiveId?: string | null) => {
      setViews(next);
      if (nextActiveId !== undefined && nextActiveId !== activeViewId) {
        setActiveViewId(nextActiveId);
        applyView(next.find((v) => v.id === nextActiveId) ?? null);
      } else {
        // Refresh baseline from current grid state when we saved.
        const grid = gridHandleRef.current;
        if (grid) {
          const after = grid.getCanonicalState();
          if (after) setBaseline(canonicalize(after));
        }
      }
    },
    [activeViewId, applyView],
  );

  return (
    <div className="flex flex-col h-[calc(100vh-3.5rem)]">
      <div className="flex items-center justify-between px-4 py-3 border-b bg-background">
        <div className="flex items-center gap-3">
          <h1 className="text-lg font-semibold capitalize">{tableKey}</h1>
          {dirty && (
            <span
              title="Unsaved changes"
              className="inline-flex items-center gap-1 text-xs text-amber-600"
            >
              <span className="size-2 rounded-full bg-amber-500" />
              Unsaved changes
            </span>
          )}
        </div>
        <ViewSelector
          tableKey={tableKey}
          views={views}
          activeView={activeView}
          dirty={dirty}
          onSelect={handleSelectView}
          onReset={handleReset}
          getCurrentState={() => gridHandleRef.current?.getCanonicalState() ?? null}
          onViewsChanged={handleViewsChanged}
        />
      </div>
      <div className="flex-1">
        <AGGridTable
          columnDefs={columnDefs}
          defaultColumnState={defaultColumnState}
          fetchRows={fetchRows}
          initialView={activeView}
          onStateChange={handleStateChange}
          getRowId={(row) =>
            String((row as Record<string, unknown>)[tableKey === "invoices" ? "invoice_id" : "order_id"])
          }
          handleRef={gridHandleRef}
        />
      </div>
    </div>
  );
}
