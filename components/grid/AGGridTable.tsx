"use client";

import { useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { AgGridReact } from "ag-grid-react";
import {
  type ColDef,
  type ColumnState,
  type GridApi,
  type GridReadyEvent,
  type IDatasource,
  themeQuartz,
} from "ag-grid-community";
import { registerAgGridModules } from "@/lib/grid/register";
import type {
  CanonicalGridState,
  GridFetchRequest,
  GridFetchResponse,
  SavedView,
} from "@/lib/grid/types";

registerAgGridModules();

export type AGGridTableHandle = {
  getCanonicalState: () => CanonicalGridState | null;
  applyState: (state: CanonicalGridState) => void;
  resetToDefault: () => void;
  getApi: () => GridApi | null;
};

export type AGGridTableProps<TRow> = {
  columnDefs: ColDef<TRow>[];
  defaultColumnState: ColumnState[];
  fetchRows: (req: GridFetchRequest, signal: AbortSignal) => Promise<GridFetchResponse<TRow>>;
  initialView?: SavedView | null;
  onStateChange?: (state: CanonicalGridState) => void;
  cacheBlockSize?: number;
  rowHeight?: number;
  getRowId: (row: TRow) => string;
  handleRef?: React.Ref<AGGridTableHandle>;
};

const DIRTY_DEBOUNCE_MS = 150;

export function AGGridTable<TRow>({
  columnDefs,
  defaultColumnState,
  fetchRows,
  initialView,
  onStateChange,
  cacheBlockSize = 100,
  rowHeight,
  getRowId,
  handleRef,
}: AGGridTableProps<TRow>) {
  const apiRef = useRef<GridApi | null>(null);
  const dirtyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hydratedRef = useRef(false);
  const inFlightRef = useRef<AbortController | null>(null);
  const [isReady, setIsReady] = useState(false);

  const getCanonicalState = useCallback((): CanonicalGridState | null => {
    const api = apiRef.current;
    if (!api) return null;
    return {
      columnState: api.getColumnState(),
      filterModel: api.getFilterModel() ?? {},
    };
  }, []);

  const fireStateChange = useCallback(() => {
    if (!hydratedRef.current) return;
    if (dirtyTimerRef.current) clearTimeout(dirtyTimerRef.current);
    dirtyTimerRef.current = setTimeout(() => {
      const state = getCanonicalState();
      if (state) onStateChange?.(state);
    }, DIRTY_DEBOUNCE_MS);
  }, [getCanonicalState, onStateChange]);

  const applyState = useCallback((state: CanonicalGridState) => {
    const api = apiRef.current;
    if (!api) return;
    hydratedRef.current = false;
    api.applyColumnState({ state: state.columnState, applyOrder: true });
    api.setFilterModel(state.filterModel ?? null);
    api.refreshInfiniteCache();
    hydratedRef.current = true;
    fireStateChange();
  }, [fireStateChange]);

  const resetToDefault = useCallback(() => {
    const api = apiRef.current;
    if (!api) return;
    hydratedRef.current = false;
    api.applyColumnState({ state: defaultColumnState, applyOrder: true });
    api.setFilterModel(null);
    api.refreshInfiniteCache();
    hydratedRef.current = true;
    fireStateChange();
  }, [defaultColumnState, fireStateChange]);

  useImperativeHandle(
    handleRef,
    () => ({
      getCanonicalState,
      applyState,
      resetToDefault,
      getApi: () => apiRef.current,
    }),
    [getCanonicalState, applyState, resetToDefault],
  );

  const buildDatasource = useCallback((): IDatasource => {
    return {
      getRows: async (params) => {
        if (inFlightRef.current) inFlightRef.current.abort();
        const controller = new AbortController();
        inFlightRef.current = controller;

        try {
          const { rows, lastRow } = await fetchRows(
            {
              startRow: params.startRow,
              endRow: params.endRow,
              sortModel: params.sortModel as { colId: string; sort: "asc" | "desc" }[],
              filterModel: params.filterModel as Record<
                string,
                Parameters<typeof params.successCallback>[0] extends unknown ? never : never
              > ?? {},
            },
            controller.signal,
          );
          params.successCallback(rows as object[], lastRow ?? undefined);
        } catch (err) {
          if ((err as Error).name === "AbortError") return;
          console.error("[AGGridTable] fetchRows failed", err);
          params.failCallback();
        }
      },
    };
  }, [fetchRows]);

  const onGridReady = useCallback(
    (event: GridReadyEvent) => {
      apiRef.current = event.api;

      // Hydrate view state BEFORE attaching dirty listeners — otherwise the
      // initial applyColumnState fires events that look like user edits.
      const seedState =
        initialView?.state.columnState && initialView.state.columnState.length > 0
          ? initialView.state.columnState
          : defaultColumnState;

      event.api.applyColumnState({ state: seedState, applyOrder: true });
      if (initialView?.state.filterModel) {
        event.api.setFilterModel(initialView.state.filterModel);
      }

      event.api.setGridOption("datasource", buildDatasource());

      hydratedRef.current = true;
      setIsReady(true);

      // Emit the initial baseline so parent can store it.
      const state = {
        columnState: event.api.getColumnState(),
        filterModel: event.api.getFilterModel() ?? {},
      };
      onStateChange?.(state);
    },
    [buildDatasource, defaultColumnState, initialView, onStateChange],
  );

  // Rebuild datasource when fetchRows identity changes (e.g. user switches view).
  useEffect(() => {
    if (!isReady || !apiRef.current) return;
    apiRef.current.setGridOption("datasource", buildDatasource());
  }, [buildDatasource, isReady]);

  useEffect(() => {
    return () => {
      if (dirtyTimerRef.current) clearTimeout(dirtyTimerRef.current);
      inFlightRef.current?.abort();
    };
  }, []);

  return (
    <div className="h-full w-full">
      <AgGridReact<TRow>
        theme={themeQuartz}
        columnDefs={columnDefs}
        defaultColDef={{
          sortable: true,
          filter: true,
          resizable: true,
          floatingFilter: true,
          flex: 1,
          minWidth: 100,
        }}
        rowModelType="infinite"
        cacheBlockSize={cacheBlockSize}
        maxBlocksInCache={20}
        infiniteInitialRowCount={cacheBlockSize}
        getRowId={(p) => getRowId(p.data)}
        rowHeight={rowHeight}
        onGridReady={onGridReady}
        onSortChanged={fireStateChange}
        onFilterChanged={fireStateChange}
        onColumnMoved={fireStateChange}
        onColumnPinned={fireStateChange}
        onColumnVisible={fireStateChange}
        onColumnResized={fireStateChange}
        onDisplayedColumnsChanged={fireStateChange}
      />
    </div>
  );
}
