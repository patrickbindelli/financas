-- The two Partners: the only people allowed to see or change any data.
create table public.partners (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (btrim(display_name) <> ''),
  created_at timestamptz not null default now()
);

alter table public.partners enable row level security;

-- True when the current request is signed in as a Partner. Every policy on
-- financial data goes through this check. SECURITY DEFINER so policies can
-- call it without the caller needing to read `partners` themselves.
create function public.is_partner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.partners where user_id = (select auth.uid())
  );
$$;

revoke execute on function public.is_partner() from public;
grant execute on function public.is_partner() to anon, authenticated;

-- Partners can see each other. Nobody can add, change or remove a Partner
-- through the API: that happens during setup with the service role.
create policy "Partners read partners"
  on public.partners for select
  to authenticated
  using ((select public.is_partner()));
