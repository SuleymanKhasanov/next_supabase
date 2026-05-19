import type { ColDef, ColumnState } from "ag-grid-community";
import type { TableKey } from "@/lib/db/types";
import { COLUMNS_BY_TABLE, type ColumnMeta } from "./columns";

function toColDef(meta: ColumnMeta): ColDef {
  const base: ColDef = {
    colId: meta.colId,
    field: meta.colId,
    headerName: meta.headerName,
    flex: 1,
    minWidth: meta.width ?? 120,
    hide: !meta.initiallyVisible,
  };

  if (meta.filterType === "text") {
    base.filter = "agTextColumnFilter";
  } else if (meta.filterType === "number") {
    base.filter = "agNumberColumnFilter";
    base.valueFormatter = (p) => {
      if (p.value == null || p.value === "") return "";
      const n = typeof p.value === "number" ? p.value : Number(p.value);
      return Number.isFinite(n) ? n.toLocaleString(undefined, { maximumFractionDigits: 2 }) : String(p.value);
    };
  } else if (meta.filterType === "date") {
    base.filter = "agDateColumnFilter";
  } else if (meta.filterType === "set") {
    // Community has no Set Filter; emulate via text equality dropdown.
    // We render values via cell renderer if needed.
    base.filter = "agTextColumnFilter";
  }
  return base;
}

export function getColumnDefs(table: TableKey): ColDef[] {
  return COLUMNS_BY_TABLE[table].map(toColDef);
}

export function getDefaultColumnState(table: TableKey): ColumnState[] {
  return COLUMNS_BY_TABLE[table].map((m) => ({
    colId: m.colId,
    hide: !m.initiallyVisible,
    sort: null,
    sortIndex: null,
    flex: 1,
    pinned: null,
  }));
}
