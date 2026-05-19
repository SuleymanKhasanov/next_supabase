import { createClient } from "@supabase/supabase-js";
import { faker } from "@faker-js/faker";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { config } from "dotenv";
import type { Database } from "../lib/db/types";

config({ path: ".env.local" });

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_ROLE = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SERVICE_ROLE) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local");
  process.exit(1);
}

const admin = createClient<Database>(SUPABASE_URL, SERVICE_ROLE, {
  auth: { persistSession: false },
});

const INVOICE_STATUSES = ["draft", "sent", "paid", "overdue", "cancelled"] as const;
const ORDER_STATUSES = ["pending", "confirmed", "processing", "delivered"] as const;

faker.seed(42);

type InvoiceRow = {
  invoice_id: string;
  customer_name: string;
  customer_email: string;
  invoice_date: string;
  due_date: string;
  amount: number;
  tax: number;
  status: (typeof INVOICE_STATUSES)[number];
  payment_method: string | null;
  notes: string | null;
};

type OrderRow = {
  order_id: string;
  customer_name: string;
  customer_phone: string;
  order_date: string;
  shipping_address: string;
  items_count: number;
  subtotal: number;
  shipping_cost: number;
  discount: number;
  status: (typeof ORDER_STATUSES)[number];
  tracking_number: string | null;
  estimated_delivery: string | null;
};

function genInvoices(n: number): InvoiceRow[] {
  return Array.from({ length: n }, (_, i) => {
    const issued = faker.date.between({ from: "2024-01-01", to: "2025-12-31" });
    const due = new Date(issued);
    due.setDate(due.getDate() + faker.number.int({ min: 7, max: 60 }));
    return {
      invoice_id: `INV-${String(i + 1).padStart(6, "0")}`,
      customer_name: faker.person.fullName(),
      customer_email: faker.internet.email().toLowerCase(),
      invoice_date: issued.toISOString().slice(0, 10),
      due_date: due.toISOString().slice(0, 10),
      amount: Number(faker.commerce.price({ min: 50, max: 9999, dec: 2 })),
      tax: faker.helpers.arrayElement([0, 5, 7.5, 10, 12, 20]),
      status: faker.helpers.arrayElement(INVOICE_STATUSES),
      payment_method: faker.helpers.maybe(
        () => faker.helpers.arrayElement(["card", "bank_transfer", "cash", "paypal"]),
        { probability: 0.7 },
      ) ?? null,
      notes: faker.helpers.maybe(() => faker.lorem.sentence(), { probability: 0.3 }) ?? null,
    };
  });
}

function genOrders(n: number): OrderRow[] {
  return Array.from({ length: n }, (_, i) => {
    const placed = faker.date.between({ from: "2024-01-01", to: "2025-12-31" });
    const eta = new Date(placed);
    eta.setDate(eta.getDate() + faker.number.int({ min: 1, max: 21 }));
    return {
      order_id: `ORD-${String(i + 1).padStart(6, "0")}`,
      customer_name: faker.person.fullName(),
      customer_phone: faker.phone.number({ style: "international" }),
      order_date: placed.toISOString().slice(0, 10),
      shipping_address: `${faker.location.streetAddress()}, ${faker.location.city()}, ${faker.location.country()}`,
      items_count: faker.number.int({ min: 1, max: 25 }),
      subtotal: Number(faker.commerce.price({ min: 20, max: 4999, dec: 2 })),
      shipping_cost: Number(faker.commerce.price({ min: 0, max: 50, dec: 2 })),
      discount: faker.helpers.arrayElement([0, 5, 10, 15, 20, 25]),
      status: faker.helpers.arrayElement(ORDER_STATUSES),
      tracking_number: faker.helpers.maybe(() => faker.string.alphanumeric(12).toUpperCase(), { probability: 0.6 }) ?? null,
      estimated_delivery: faker.helpers.maybe(() => eta.toISOString().slice(0, 10), { probability: 0.8 }) ?? null,
    };
  });
}

// Fields that the DB generates / fills itself — must be stripped before insert.
const GENERATED_FIELDS = ["total", "created_at"] as const;

function stripGenerated<T>(row: T): T {
  const out = { ...(row as Record<string, unknown>) };
  for (const k of GENERATED_FIELDS) delete out[k];
  return out as T;
}

function tryLoadJson<T>(path: string): T[] | null {
  if (!existsSync(path)) return null;
  try {
    const raw = readFileSync(path, "utf-8");
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      console.warn(`[seed] ${path} is not a JSON array, ignoring`);
      return null;
    }
    return (parsed as T[]).map(stripGenerated);
  } catch (err) {
    console.warn(`[seed] failed to parse ${path}:`, err);
    return null;
  }
}

async function insertInvoices(rows: InvoiceRow[]) {
  const BATCH = 500;
  for (let i = 0; i < rows.length; i += BATCH) {
    const { error } = await admin.from("invoices").insert(rows.slice(i, i + BATCH));
    if (error) throw new Error(`insert into invoices (batch ${i}): ${error.message}`);
    process.stdout.write(`  invoices: ${Math.min(i + BATCH, rows.length)}/${rows.length}\r`);
  }
  process.stdout.write("\n");
}

async function insertOrders(rows: OrderRow[]) {
  const BATCH = 500;
  for (let i = 0; i < rows.length; i += BATCH) {
    const { error } = await admin.from("orders").insert(rows.slice(i, i + BATCH));
    if (error) throw new Error(`insert into orders (batch ${i}): ${error.message}`);
    process.stdout.write(`  orders: ${Math.min(i + BATCH, rows.length)}/${rows.length}\r`);
  }
  process.stdout.write("\n");
}

async function main() {
  const dataDir = join(process.cwd(), "supabase", "data");

  console.log("Clearing existing rows (orders, invoices)...");
  await admin.from("orders").delete().neq("order_id", "__never__");
  await admin.from("invoices").delete().neq("invoice_id", "__never__");

  const invoiceJson = tryLoadJson<InvoiceRow>(join(dataDir, "invoices.json"));
  const orderJson = tryLoadJson<OrderRow>(join(dataDir, "orders.json"));

  const invoices = invoiceJson ?? genInvoices(2000);
  const orders = orderJson ?? genOrders(2000);

  console.log(`Inserting ${invoices.length} invoices (${invoiceJson ? "from JSON" : "faker"})...`);
  await insertInvoices(invoices);

  console.log(`Inserting ${orders.length} orders (${orderJson ? "from JSON" : "faker"})...`);
  await insertOrders(orders);

  console.log("Seed complete.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
