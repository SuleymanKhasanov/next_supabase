// Hand-maintained DB types. Replace with generated output via `pnpm db:types`
// once a Supabase project is linked.

export type Json = string | number | boolean | null | { [k: string]: Json } | Json[];

export type InvoiceStatus = "draft" | "sent" | "paid" | "overdue" | "cancelled";
export type OrderStatus = "pending" | "confirmed" | "processing" | "delivered";
export type TableKey = "invoices" | "orders";

export type InvoiceRow = {
  invoice_id: string;
  customer_name: string;
  customer_email: string;
  invoice_date: string;
  due_date: string;
  amount: number;
  tax: number;
  total: number;
  status: InvoiceStatus;
  payment_method: string | null;
  notes: string | null;
  created_at: string;
};

export type OrderRow = {
  order_id: string;
  customer_name: string;
  customer_phone: string;
  order_date: string;
  shipping_address: string;
  items_count: number;
  subtotal: number;
  shipping_cost: number;
  discount: number;
  total: number;
  status: OrderStatus;
  tracking_number: string | null;
  estimated_delivery: string | null;
  created_at: string;
};

export type ViewRow = {
  id: string;
  user_id: string;
  table_key: TableKey;
  name: string;
  state: Json;
  is_default: boolean;
  created_at: string;
  updated_at: string;
};

export type Database = {
  public: {
    Tables: {
      invoices: {
        Row: InvoiceRow;
        Insert: Omit<InvoiceRow, "total" | "created_at"> & { created_at?: string };
        Update: Partial<Omit<InvoiceRow, "total">>;
        Relationships: [];
      };
      orders: {
        Row: OrderRow;
        Insert: Omit<OrderRow, "total" | "created_at"> & { created_at?: string };
        Update: Partial<Omit<OrderRow, "total">>;
        Relationships: [];
      };
      views: {
        Row: ViewRow;
        Insert: Omit<ViewRow, "id" | "created_at" | "updated_at"> & {
          id?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<ViewRow>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      set_default_view: { Args: { p_view_id: string }; Returns: void };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
