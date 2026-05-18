import type { ColumnState } from "ag-grid-community";
import type { TableKey } from "@/lib/db/types";

export type SortDir = "asc" | "desc";

export type GridSortItem = { colId: string; sort: SortDir };

// Mirrors AG-Grid's wire format for filterModel entries.
export type AgFilterEntry =
  | TextFilter
  | NumberFilter
  | DateFilter
  | SetFilter
  | CombinedFilter;

export type TextOp =
  | "contains"
  | "notContains"
  | "equals"
  | "notEqual"
  | "startsWith"
  | "endsWith"
  | "blank"
  | "notBlank";

export type ComparableOp =
  | "equals"
  | "notEqual"
  | "lessThan"
  | "lessThanOrEqual"
  | "greaterThan"
  | "greaterThanOrEqual"
  | "inRange"
  | "blank"
  | "notBlank";

export type TextFilter = {
  filterType: "text";
  type: TextOp;
  filter?: string | null;
};

export type NumberFilter = {
  filterType: "number";
  type: ComparableOp;
  filter?: number | null;
  filterTo?: number | null;
};

export type DateFilter = {
  filterType: "date";
  type: ComparableOp;
  dateFrom?: string | null;
  dateTo?: string | null;
};

export type SetFilter = {
  filterType: "set";
  values: string[];
};

export type CombinedFilter = {
  filterType: "text" | "number" | "date";
  operator: "AND" | "OR";
  conditions: AgFilterEntry[];
};

export type GridFetchRequest = {
  startRow: number;
  endRow: number;
  sortModel: GridSortItem[];
  filterModel: Record<string, AgFilterEntry>;
};

export type GridFetchResponse<TRow> = {
  rows: TRow[];
  lastRow: number | null;
};

export type CanonicalGridState = {
  columnState: ColumnState[];
  filterModel: Record<string, unknown>;
};

export type SavedView = {
  id: string;
  name: string;
  table_key: TableKey;
  state: CanonicalGridState;
  is_default: boolean;
  updated_at: string;
};
