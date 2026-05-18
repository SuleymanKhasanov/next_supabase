import deepEqual from "fast-deep-equal";
import type { ColumnState } from "ag-grid-community";
import type { CanonicalGridState } from "./types";

const KEEP_COLUMN_KEYS = [
  "colId",
  "hide",
  "pinned",
  "sort",
  "sortIndex",
  "width",
  "flex",
  "rowGroup",
  "pivot",
  "aggFunc",
] as const;

function normalizeColumn(c: ColumnState): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const src = c as unknown as Record<string, unknown>;
  for (const k of KEEP_COLUMN_KEYS) {
    out[k] = src[k] ?? null;
  }
  return out;
}

function sortObjectKeys<T extends Record<string, unknown>>(obj: T): T {
  return Object.keys(obj)
    .sort()
    .reduce<Record<string, unknown>>((acc, k) => {
      acc[k] = obj[k];
      return acc;
    }, {}) as T;
}

export function canonicalize(state: CanonicalGridState): CanonicalGridState {
  return {
    // Preserve array order — it carries display-order semantics.
    columnState: state.columnState.map(normalizeColumn) as unknown as ColumnState[],
    filterModel: sortObjectKeys(state.filterModel ?? {}),
  };
}

export function isDirty(a: CanonicalGridState, b: CanonicalGridState): boolean {
  return !deepEqual(canonicalize(a), canonicalize(b));
}
