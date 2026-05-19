-- INVOICES (fields per spec)
create table public.invoices (
  invoice_id        text primary key,
  customer_name     text not null,
  customer_email    text not null,
  invoice_date      date not null,
  due_date          date not null,
  amount            numeric(12,2) not null,
  tax               numeric(5,2)  not null,
  total             numeric(12,2) generated always as (amount + amount * tax / 100) stored,
  status            text not null check (status in ('draft','sent','paid','overdue','cancelled')),
  payment_method    text,
  notes             text,
  created_at        timestamptz default now()
);
create index invoices_invoice_date_idx  on public.invoices (invoice_date desc);
create index invoices_status_idx        on public.invoices (status);
create index invoices_customer_name_idx on public.invoices (customer_name);

-- ORDERS (fields per spec)
create table public.orders (
  order_id            text primary key,
  customer_name       text not null,
  customer_phone      text not null,
  order_date          date not null,
  shipping_address    text not null,
  items_count         integer not null,
  subtotal            numeric(12,2) not null,
  shipping_cost       numeric(12,2) not null,
  discount            numeric(5,2)  not null,
  -- Discount applies to subtotal only; shipping_cost is added on top.
  total               numeric(12,2) generated always as
                        (subtotal * (100 - discount) / 100 + shipping_cost) stored,
  status              text not null check (status in ('pending','confirmed','processing','delivered')),
  tracking_number     text,
  estimated_delivery  date,
  created_at          timestamptz default now()
);
create index orders_order_date_idx     on public.orders (order_date desc);
create index orders_status_idx         on public.orders (status);
create index orders_customer_name_idx  on public.orders (customer_name);

-- VIEWS (per-user saved grid configurations)
create table public.views (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  table_key   text not null check (table_key in ('invoices','orders')),
  name        text not null,
  state       jsonb not null,
  is_default  boolean not null default false,
  created_at  timestamptz default now(),
  updated_at  timestamptz default now()
);
create unique index views_user_table_name_idx on public.views (user_id, table_key, name);
create index        views_user_table_idx       on public.views (user_id, table_key);
create unique index views_one_default_idx      on public.views (user_id, table_key) where is_default;

create or replace function public.set_updated_at() returns trigger language plpgsql as $$
  begin new.updated_at = now(); return new; end
$$;
create trigger views_updated_at before update on public.views
  for each row execute function public.set_updated_at();
