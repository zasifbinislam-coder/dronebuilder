-- Fix: catalog_sync() failed the whole batch ("ON CONFLICT DO UPDATE command cannot affect row a second time")
-- when one batch held two rows with the same shop+url+name. Keep one row per uid instead.
create or replace function public.catalog_sync(p_secret text, p_shop text, p_rows jsonb, p_started timestamptz default null, p_finish boolean default false)
returns integer language plpgsql security definer set search_path = public as $$
declare n integer := 0;
begin
  if p_secret is null or length(p_secret) < 24
     or not exists (select 1 from catalog_sync_secret where hash = encode(sha256(convert_to(p_secret, 'utf8')), 'hex')) then
    raise exception 'bad sync secret' using errcode = '42501';
  end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 1000 then raise exception 'rows must be an array of at most 1000'; end if;
  insert into catalog_items (uid, k, name, shop, url, price, currency, usd, in_stock, specs, seen_at)
  select distinct on (md5(p_shop || '|' || r.url || '|' || r.name)) md5(p_shop || '|' || r.url || '|' || r.name), r.k, r.name, p_shop, r.url, r.price, r.currency, r.usd, coalesce(r.in_stock, true), coalesce(r.specs, '{}'), now()
  from jsonb_to_recordset(p_rows) as r(k text, name text, url text, price numeric, currency text, usd numeric, in_stock boolean, specs jsonb)
  on conflict (uid) do update set price = excluded.price, currency = excluded.currency, usd = excluded.usd,
    in_stock = excluded.in_stock, specs = excluded.specs, k = excluded.k, seen_at = now();
  get diagnostics n = row_count;
  if p_finish and p_started is not null then delete from catalog_items where shop = p_shop and seen_at < p_started; end if;
  return n;
end $$;
revoke all on function public.catalog_sync(text, text, jsonb, timestamptz, boolean) from public;
grant execute on function public.catalog_sync(text, text, jsonb, timestamptz, boolean) to anon, authenticated;
