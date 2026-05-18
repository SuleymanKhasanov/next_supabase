alter table public.views    enable row level security;
alter table public.invoices enable row level security;
alter table public.orders   enable row level security;

-- views: CRUD only on own rows
create policy "views_select_own" on public.views
  for select using (auth.uid() = user_id);
create policy "views_insert_own" on public.views
  for insert with check (auth.uid() = user_id);
create policy "views_update_own" on public.views
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "views_delete_own" on public.views
  for delete using (auth.uid() = user_id);

-- invoices/orders: read for any authenticated user
create policy "invoices_read_authed" on public.invoices
  for select to authenticated using (true);
create policy "orders_read_authed" on public.orders
  for select to authenticated using (true);

-- Atomic helper to set a default view (clears any prior default in the same scope)
create or replace function public.set_default_view(p_view_id uuid)
returns void
language plpgsql
security invoker
as $$
declare
  v_user uuid;
  v_table text;
begin
  select user_id, table_key into v_user, v_table
    from public.views where id = p_view_id;

  if v_user is null then
    raise exception 'view % not found', p_view_id;
  end if;
  if v_user <> auth.uid() then
    raise exception 'forbidden';
  end if;

  update public.views set is_default = false
    where user_id = v_user and table_key = v_table and is_default = true and id <> p_view_id;
  update public.views set is_default = true where id = p_view_id;
end;
$$;
