import type { TableKey } from "@/lib/db/types";

export type ColumnFilterType = "text" | "number" | "date" | "set";

export type ColumnMeta = {
  colId: string;
  headerName: string;
  filterType: ColumnFilterType;
  initiallyVisible: boolean;
  setValues?: string[]; // for status enums etc.
  isNullable?: boolean;
  /** width hint for default column state */
  width?: number;
};

export const INVOICES_COLUMNS: ColumnMeta[] = [
  { colId: "invoice_id",     headerName: "Invoice ID",     filterType: "text",   initiallyVisible: true,  width: 140 },
  { colId: "customer_name",  headerName: "Customer Name",  filterType: "text",   initiallyVisible: true,  width: 180 },
  { colId: "customer_email", headerName: "Customer Email", filterType: "text",   initiallyVisible: false, width: 220 },
  { colId: "invoice_date",   headerName: "Invoice Date",   filterType: "date",   initiallyVisible: true,  width: 140 },
  { colId: "due_date",       headerName: "Due Date",       filterType: "date",   initiallyVisible: true,  width: 140 },
  { colId: "amount",         headerName: "Amount",         filterType: "number", initiallyVisible: false, width: 130 },
  { colId: "tax",            headerName: "Tax %",          filterType: "number", initiallyVisible: false, width: 110 },
  { colId: "total",          headerName: "Total",          filterType: "number", initiallyVisible: true,  width: 140 },
  {
    colId: "status",
    headerName: "Status",
    filterType: "set",
    initiallyVisible: true,
    setValues: ["draft", "sent", "paid", "overdue", "cancelled"],
    width: 120,
  },
  { colId: "payment_method", headerName: "Payment Method", filterType: "text",   initiallyVisible: false, isNullable: true, width: 150 },
  { colId: "notes",          headerName: "Notes",          filterType: "text",   initiallyVisible: false, isNullable: true, width: 240 },
];

export const ORDERS_COLUMNS: ColumnMeta[] = [
  { colId: "order_id",           headerName: "Order ID",          filterType: "text",   initiallyVisible: true,  width: 140 },
  { colId: "customer_name",      headerName: "Customer Name",     filterType: "text",   initiallyVisible: true,  width: 180 },
  { colId: "customer_phone",     headerName: "Phone",             filterType: "text",   initiallyVisible: false, width: 160 },
  { colId: "order_date",         headerName: "Order Date",        filterType: "date",   initiallyVisible: true,  width: 140 },
  { colId: "shipping_address",   headerName: "Shipping Address",  filterType: "text",   initiallyVisible: false, width: 260 },
  { colId: "items_count",        headerName: "Items",             filterType: "number", initiallyVisible: true,  width: 100 },
  { colId: "subtotal",           headerName: "Subtotal",          filterType: "number", initiallyVisible: false, width: 130 },
  { colId: "shipping_cost",      headerName: "Shipping",          filterType: "number", initiallyVisible: false, width: 120 },
  { colId: "discount",           headerName: "Discount %",        filterType: "number", initiallyVisible: false, width: 120 },
  { colId: "total",              headerName: "Total",             filterType: "number", initiallyVisible: true,  width: 130 },
  {
    colId: "status",
    headerName: "Status",
    filterType: "set",
    initiallyVisible: true,
    setValues: ["pending", "confirmed", "processing", "delivered"],
    width: 130,
  },
  { colId: "tracking_number",    headerName: "Tracking #",        filterType: "text", initiallyVisible: true, isNullable: true, width: 150 },
  { colId: "estimated_delivery", headerName: "ETA",               filterType: "date", initiallyVisible: false, isNullable: true, width: 130 },
];

export const COLUMNS_BY_TABLE: Record<TableKey, ColumnMeta[]> = {
  invoices: INVOICES_COLUMNS,
  orders: ORDERS_COLUMNS,
};

export function getColumnMap(table: TableKey): Map<string, ColumnMeta> {
  return new Map(COLUMNS_BY_TABLE[table].map((c) => [c.colId, c]));
}

export function getAllowedColIds(table: TableKey): Set<string> {
  return new Set(COLUMNS_BY_TABLE[table].map((c) => c.colId));
}
