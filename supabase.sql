create table if not exists public.user_data (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  updated_at timestamptz not null default now()
);

alter table public.user_data enable row level security;

revoke all on public.user_data from anon, authenticated;
grant select, insert, update on public.user_data to authenticated;

drop policy if exists "Users can read their own data" on public.user_data;
create policy "Users can read their own data"
  on public.user_data for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can create their own data" on public.user_data;
create policy "Users can create their own data"
  on public.user_data for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own data" on public.user_data;
create policy "Users can update their own data"
  on public.user_data for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Perfiles para identificar rol admin sin exponer service_role
create table if not exists public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'user' check (role in ('user', 'admin')),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;

drop policy if exists "Users read own profile" on public.profiles;
create policy "Users read own profile"
  on public.profiles for select to authenticated
  using ((select auth.uid()) = user_id);

-- Catálogo global de cuentas (todos los usuarios las ven; solo admin modifica)
create table if not exists public.catalog_accounts (
  id uuid primary key default gen_random_uuid(),
  account_key text unique not null,
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  updated_at timestamptz not null default now()
);

alter table public.catalog_accounts enable row level security;
revoke all on public.catalog_accounts from anon, authenticated;
grant select, insert, update, delete on public.catalog_accounts to authenticated;

drop policy if exists "Authenticated read catalog" on public.catalog_accounts;
create policy "Authenticated read catalog"
  on public.catalog_accounts for select to authenticated
  using (true);

drop policy if exists "Admin manage catalog" on public.catalog_accounts;
create policy "Admin manage catalog"
  on public.catalog_accounts for all to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.user_id = (select auth.uid()) and p.role = 'admin'
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.user_id = (select auth.uid()) and p.role = 'admin'
    )
  );
