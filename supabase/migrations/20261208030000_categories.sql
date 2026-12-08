-- Categories: the buckets every Expense belongs to. Each has a Kind.
create type public.category_kind as enum ('fixed', 'variable');

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null check (name <> ''),
  kind public.category_kind not null,
  -- The one Category Card bills are recorded under (ADR-0002).
  is_card_bill boolean not null default false,
  -- Categories are archived, never deleted, so their history stays intact.
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Active names are unique, ignoring case. Names are stored trimmed (see trigger).
create unique index categories_active_name_key
  on public.categories (lower(name))
  where archived_at is null;

-- At most one Card bill Category.
create unique index categories_one_card_bill_key
  on public.categories (is_card_bill)
  where is_card_bill;

-- Trims names and protects the Card bill Category: it always stays Variable,
-- is never archived, and keeps its mark. Renaming it is allowed.
create function public.categories_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.name := btrim(new.name);

  if tg_op = 'UPDATE' then
    new.updated_at := now();
    if new.is_card_bill is distinct from old.is_card_bill then
      raise exception 'card_bill_protected' using errcode = 'check_violation';
    end if;
  end if;

  if new.is_card_bill and (new.kind <> 'variable' or new.archived_at is not null) then
    raise exception 'card_bill_protected' using errcode = 'check_violation';
  end if;

  return new;
end;
$$;

create trigger categories_guard
  before insert or update on public.categories
  for each row execute function public.categories_guard();

alter table public.categories enable row level security;

create policy "Partners read categories"
  on public.categories for select
  to authenticated
  using ((select public.is_partner()));

create policy "Partners create categories"
  on public.categories for insert
  to authenticated
  with check ((select public.is_partner()));

create policy "Partners change categories"
  on public.categories for update
  to authenticated
  using ((select public.is_partner()))
  with check ((select public.is_partner()));

-- No delete policy, and no delete privilege either: a delete attempt fails
-- loudly instead of silently matching no rows.
revoke delete on public.categories from anon, authenticated;
