-- Drone builder: accounts, saved builds, motor library. Row-level security on every table.
-- Admin = a user whose JWT app_metadata has role = 'admin' (set from the Supabase dashboard, never from the client).

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (display_name is null or char_length(display_name) between 1 and 60),
  created_at timestamptz not null default now()
);

create table public.builds (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  mode text not null check (mode in ('prop','wb','kv','esc','weight','cells')),
  value numeric not null check (value > 0),
  state jsonb not null check (jsonb_typeof(state) = 'object' and octet_length(state::text) <= 4000),
  is_public boolean not null default false,
  slug text not null unique default substr(replace(gen_random_uuid()::text, '-', ''), 1, 10),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index builds_user_id_idx on public.builds (user_id, updated_at desc);

create table public.motors (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  stator text,
  kv integer check (kv > 0),
  weight_g numeric check (weight_g > 0),
  source_url text not null check (source_url ~ '^https?://')
);

create table public.motor_tests (
  id uuid primary key default gen_random_uuid(),
  motor_id uuid not null references public.motors (id) on delete cascade,
  prop text not null,
  cells integer not null check (cells between 1 and 24),
  max_thrust_g numeric check (max_thrust_g > 0),
  max_a numeric check (max_a > 0),
  thrust50_g numeric check (thrust50_g > 0),
  a50 numeric check (a50 > 0),
  source_url text not null check (source_url ~ '^https?://')
);
create index motor_tests_motor_id_idx on public.motor_tests (motor_id);

-- helpers ---------------------------------------------------------------
create or replace function public.is_admin() returns boolean
language sql stable as $$ select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false) $$;

create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at = now(); return new; end $$;
create trigger builds_touch before update on public.builds for each row execute function public.touch_updated_at();

-- at most 100 builds per user
create or replace function public.cap_builds() returns trigger
language plpgsql as $$
begin
  if (select count(*) from public.builds where user_id = new.user_id) >= 100 then
    raise exception 'build limit reached (100)' using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger builds_cap before insert on public.builds for each row execute function public.cap_builds();

-- profile row for every new account
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name) values (new.id, nullif(split_part(new.email, '@', 1), ''));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- row-level security ----------------------------------------------------
alter table public.profiles    enable row level security;
alter table public.builds      enable row level security;
alter table public.motors      enable row level security;
alter table public.motor_tests enable row level security;

create policy profiles_own_select on public.profiles for select to authenticated using (id = auth.uid());
create policy profiles_own_update on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy builds_owner_all   on public.builds for all    to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy builds_public_read on public.builds for select to anon, authenticated using (is_public);

create policy motors_read  on public.motors for select to anon, authenticated using (true);
create policy motors_admin on public.motors for all    to authenticated using (public.is_admin()) with check (public.is_admin());
create policy tests_read   on public.motor_tests for select to anon, authenticated using (true);
create policy tests_admin  on public.motor_tests for all    to authenticated using (public.is_admin()) with check (public.is_admin());

-- table privileges (RLS still decides which rows)
grant usage on schema public to anon, authenticated;
grant select on public.builds, public.motors, public.motor_tests to anon;
grant select, insert, update, delete on public.builds to authenticated;
grant select, update (display_name) on public.profiles to authenticated;
grant select, insert, update, delete on public.motors, public.motor_tests to authenticated;
