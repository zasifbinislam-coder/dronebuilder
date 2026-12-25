-- Parts catalog (motors, ESCs, batteries, props, ...) copied from shops that publish their product list.
-- Everyone can read it. Nobody can write to the table directly: only the catalog_sync() function can, and only
-- with a secret whose hash is stored in catalog_sync_secret. That secret is NOT the service-role key and can
-- touch nothing but this table, so the auto-update job never needs the all-powerful key.
create table public.catalog_items (
  uid      text primary key,
  k        text not null check (k in ('motor','esc','battery','prop','fc','frame','connector','wire','cap','pdb')),
  name     text not null check (length(name) between 1 and 300),
  shop     text not null check (shop ~ '^[a-z0-9_-]{1,30}$'),
  url      text not null check (url ~ '^https://' and length(url) <= 500),
  price    numeric(12,2) check (price is null or (price > 0 and price < 10000000)),   -- in the shop's own currency; null = ask the seller
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  usd      numeric(12,2) check (usd is null or (usd > 0 and usd < 10000000)),         -- same price in USD at fetch time; the app converts to BDT when showing
  in_stock boolean not null default true,
  specs    jsonb not null default '{}' check (jsonb_typeof(specs) = 'object' and length(specs::text) <= 500),
  seen_at  timestamptz not null default now()
);
create index catalog_items_k_usd on public.catalog_items (k, usd);
create index catalog_items_shop on public.catalog_items (shop, seen_at);

alter table public.catalog_items enable row level security;
create policy "catalog is public" on public.catalog_items for select to anon, authenticated using (true);
revoke all on public.catalog_items from anon, authenticated;
grant select on public.catalog_items to anon, authenticated;

-- one row: sha256 (hex) of the sync secret. No policies and no grants: unreachable from the API.
create table public.catalog_sync_secret (hash text primary key check (hash ~ '^[0-9a-f]{64}$'));
alter table public.catalog_sync_secret enable row level security;
revoke all on public.catalog_sync_secret from anon, authenticated;

-- Upsert rows for one shop. p_finish = true also removes that shop's rows not seen since p_started (items it stopped selling).
create function public.catalog_sync(p_secret text, p_shop text, p_rows jsonb, p_started timestamptz default null, p_finish boolean default false)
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
