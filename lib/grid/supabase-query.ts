import type {
  AgFilterEntry,
  ComparableOp,
  GridFetchRequest,
  TextFilter,
  NumberFilter,
  DateFilter,
  SetFilter,
  CombinedFilter,
} from "./types";
import type { ColumnMeta } from "./columns";

// Minimal structural type for the subset of PostgrestFilterBuilder methods
// we call — avoids depending on @supabase/postgrest-js exports directly.
type QB = {
  eq(col: string, v: unknown): QB;
  neq(col: string, v: unknown): QB;
  lt(col: string, v: unknown): QB;
  lte(col: string, v: unknown): QB;
  gt(col: string, v: unknown): QB;
  gte(col: string, v: unknown): QB;
  is(col: string, v: unknown): QB;
  in(col: string, v: readonly unknown[]): QB;
  ilike(col: string, v: string): QB;
  not(col: string, op: string, v: unknown): QB;
  or(filters: string): QB;
  order(col: string, opts: { ascending: boolean }): QB;
  range(from: number, to: number): QB;
};

const MAX_PAGE = 200;

function normalizeDate(s: string | null | undefined): string | null {
  if (!s) return null;
  // AG-Grid commonly emits 'YYYY-MM-DD HH:mm:ss'. PostgREST accepts ISO.
  const trimmed = s.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  return trimmed.includes("T") ? trimmed : trimmed.replace(" ", "T");
}

function escapeOrValue(v: unknown): string {
  if (v === null || v === undefined) return "null";
  // PostgREST .or() needs commas escaped; wrap in double-quotes if so.
  const s = String(v);
  if (s.includes(",") || s.includes("(") || s.includes(")")) return `"${s.replace(/"/g, '\\"')}"`;
  return s;
}

function applyText(qb: QB, col: string, f: TextFilter): QB {
  const v = (f.filter ?? "").toString();
  switch (f.type) {
    case "contains":     return qb.ilike(col, `%${v}%`);
    case "notContains":  return qb.not(col, "ilike", `%${v}%`);
    case "equals":       return qb.eq(col, v);
    case "notEqual":     return qb.neq(col, v);
    case "startsWith":   return qb.ilike(col, `${v}%`);
    case "endsWith":     return qb.ilike(col, `%${v}`);
    case "blank":        return qb.or(`${col}.is.null,${col}.eq.`);
    case "notBlank":     return qb.not(col, "is", null).neq(col, "");
    default: {
      const _exhaustive: never = f.type;
      throw new Error(`Unsupported text op: ${_exhaustive}`);
    }
  }
}

function applyComparable(
  qb: QB,
  col: string,
  op: ComparableOp,
  primary: number | string | null,
  secondary: number | string | null,
): QB {
  switch (op) {
    case "equals":              return qb.eq(col, primary as never);
    case "notEqual":            return qb.neq(col, primary as never);
    case "lessThan":            return qb.lt(col, primary as never);
    case "lessThanOrEqual":     return qb.lte(col, primary as never);
    case "greaterThan":         return qb.gt(col, primary as never);
    case "greaterThanOrEqual":  return qb.gte(col, primary as never);
    case "inRange":
      return qb.gte(col, primary as never).lte(col, (secondary ?? primary) as never);
    case "blank":               return qb.is(col, null);
    case "notBlank":            return qb.not(col, "is", null);
    default: {
      const _exhaustive: never = op;
      throw new Error(`Unsupported numeric op: ${_exhaustive}`);
    }
  }
}

function applyNumber(qb: QB, col: string, f: NumberFilter): QB {
  return applyComparable(qb, col, f.type, f.filter ?? null, f.filterTo ?? null);
}

function applyDate(qb: QB, col: string, f: DateFilter): QB {
  return applyComparable(qb, col, f.type, normalizeDate(f.dateFrom), normalizeDate(f.dateTo));
}

function applySet(qb: QB, col: string, f: SetFilter): QB {
  if (!f.values || f.values.length === 0) return qb;
  return qb.in(col, f.values);
}

function leafToOrFragment(col: string, f: AgFilterEntry): string {
  if ("operator" in f) {
    throw new Error("Nested combined filters are not supported in OR fragments");
  }
  if (f.filterType === "text") {
    const v = escapeOrValue(f.filter ?? "");
    switch (f.type) {
      case "contains":     return `${col}.ilike.%${v}%`;
      case "notContains":  return `${col}.not.ilike.%${v}%`;
      case "equals":       return `${col}.eq.${v}`;
      case "notEqual":     return `${col}.neq.${v}`;
      case "startsWith":   return `${col}.ilike.${v}%`;
      case "endsWith":     return `${col}.ilike.%${v}`;
      case "blank":        return `${col}.is.null`;
      case "notBlank":     return `${col}.not.is.null`;
    }
  }
  if (f.filterType === "number" || f.filterType === "date") {
    const primaryRaw = f.filterType === "number" ? f.filter : normalizeDate(f.dateFrom);
    const secondaryRaw = f.filterType === "number" ? f.filterTo : normalizeDate(f.dateTo);
    const primary = escapeOrValue(primaryRaw);
    const secondary = escapeOrValue(secondaryRaw ?? primaryRaw);
    switch (f.type) {
      case "equals":              return `${col}.eq.${primary}`;
      case "notEqual":            return `${col}.neq.${primary}`;
      case "lessThan":            return `${col}.lt.${primary}`;
      case "lessThanOrEqual":     return `${col}.lte.${primary}`;
      case "greaterThan":         return `${col}.gt.${primary}`;
      case "greaterThanOrEqual":  return `${col}.gte.${primary}`;
      case "inRange":             return `and(${col}.gte.${primary},${col}.lte.${secondary})`;
      case "blank":               return `${col}.is.null`;
      case "notBlank":            return `${col}.not.is.null`;
    }
  }
  throw new Error(`Unsupported leaf in OR: ${f.filterType}`);
}

function applyCombined(qb: QB, col: string, f: CombinedFilter): QB {
  const conds = f.conditions ?? [];
  if (conds.length === 0) return qb;
  if (f.operator === "AND") {
    return conds.reduce<QB>((acc, c) => applyOne(acc, col, c), qb);
  }
  // OR: combine fragments
  const fragments = conds.map((c) => leafToOrFragment(col, c));
  return qb.or(fragments.join(","));
}

function applyOne(qb: QB, col: string, f: AgFilterEntry): QB {
  if ("operator" in f) return applyCombined(qb, col, f);
  if (f.filterType === "text")   return applyText(qb, col, f);
  if (f.filterType === "number") return applyNumber(qb, col, f);
  if (f.filterType === "date")   return applyDate(qb, col, f);
  if (f.filterType === "set")    return applySet(qb, col, f);
  return qb;
}

export function applyGridQuery(
  qb: QB,
  body: GridFetchRequest,
  columnMap: Map<string, ColumnMeta>,
): { qb: QB; pageSize: number } {
  let next = qb;

  // Filters
  for (const [colId, filter] of Object.entries(body.filterModel ?? {})) {
    const meta = columnMap.get(colId);
    if (!meta) continue; // silently drop unknown columns
    next = applyOne(next, colId, filter);
  }

  // Sort (priority preserved by array order)
  for (const sort of body.sortModel ?? []) {
    if (!columnMap.has(sort.colId)) continue;
    next = next.order(sort.colId, { ascending: sort.sort === "asc" });
  }

  // Pagination
  const start = Math.max(0, body.startRow);
  const end = Math.max(start, Math.min(body.endRow, start + MAX_PAGE));
  const pageSize = end - start;
  next = next.range(start, end - 1);

  return { qb: next, pageSize };
}
