-- The Plan: Planned incomes, Planned bills and Planned contributions for a
-- Period. See openspec/changes/add-plan/design.md.

create type public.planned_item_kind as enum ('income', 'bill', 'contribution');

create table public.planned_items (
  id uuid primary key default gen_random_uuid(),
  -- First day of the month the Period is named after, as on `transactions`.
  period date not null check (extract(day from period) = 1),
  kind public.planned_item_kind not null,
  -- A contribution has none: it is shown under its Reserve's name.
  name text check (name is null or btrim(name) <> ''),
  -- Centavos. Always positive, whatever the kind.
  amount bigint not null check (amount > 0),
  -- The Due date of a bill, or the Expected date of an income or contribution.
  date date not null,
  earner_id uuid references public.partners (user_id) on delete restrict,
  category_id uuid references public.categories (id) on delete restrict,
  reserve_id uuid references public.reserves (id) on delete restrict,
  -- The item in the previous Period this one was copied from. Unique, so an
  -- item is copied once while its copy exists.
  copied_from uuid unique references public.planned_items (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint planned_items_income_shape check (
    kind <> 'income'
    or (name is not null and earner_id is not null and category_id is null and reserve_id is null)
  ),
  constraint planned_items_bill_shape check (
    kind <> 'bill'
    or (name is not null and category_id is not null and earner_id is null and reserve_id is null)
  ),
  constraint planned_items_contribution_shape check (
    kind <> 'contribution'
    or (reserve_id is not null and name is null and earner_id is null and category_id is null)
  )
);

create index planned_items_period_idx on public.planned_items (period, date);

-- One Planned contribution per Reserve in a Plan.
create unique index planned_items_one_contribution_per_reserve
  on public.planned_items (period, reserve_id)
  where kind = 'contribution';

-- Row Level Security ----------------------------------------------------------

alter table public.planned_items enable row level security;

create policy "Partners read planned items"
  on public.planned_items for select
  to authenticated
  using ((select public.is_partner()));

create policy "Partners add planned items"
  on public.planned_items for insert
  to authenticated
  with check ((select public.is_partner()));

create policy "Partners change planned items"
  on public.planned_items for update
  to authenticated
  using ((select public.is_partner()))
  with check ((select public.is_partner()));

create policy "Partners delete planned items"
  on public.planned_items for delete
  to authenticated
  using ((select public.is_partner()));

-- Rules for every Planned item write ------------------------------------------

-- SECURITY DEFINER so it reads the Opening balance, Categories, Reserves and
-- Transactions the same way whoever is writing; Row Level Security still
-- decides who may write at all.
create function public.planned_items_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_period date := public.period_of(public.today_in_sao_paulo());
  -- Test setup and cleanup use the service-role key, never the app, and they
  -- need items in past Periods. Every other rule still applies to them.
  window_applies boolean := coalesce((select auth.role()), '') <> 'service_role';
begin
  -- Only the Current Period's Plan and the next Period's can change.
  if window_applies and (
    (tg_op <> 'INSERT' and old.period not in (current_period, (current_period + interval '1 month')::date))
    or (tg_op <> 'DELETE' and new.period not in (current_period, (current_period + interval '1 month')::date))
  ) then
    raise exception 'plan_period_closed' using errcode = 'check_violation';
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;

  if not exists (select 1 from public.opening_balance) then
    raise exception 'opening_balance_missing' using errcode = 'check_violation';
  end if;

  new.name := nullif(btrim(new.name), '');
  if tg_op = 'UPDATE' then
    new.created_at := old.created_at;
    new.updated_at := now();

    -- An item stays in its Period and kind. Where it was copied from only
    -- becomes null, when the source item is deleted (`on delete set null`).
    if new.period is distinct from old.period
      or new.kind is distinct from old.kind
      or (new.copied_from is distinct from old.copied_from and new.copied_from is not null) then
      raise exception 'plan_item_fixed' using errcode = 'check_violation';
    end if;
  end if;

  -- The date falls in the item's Period or one Period either side, the same
  -- arithmetic as `transactions_guard`.
  if abs(
    (extract(year from new.period) * 12 + extract(month from new.period))
    - (extract(year from public.period_of(new.date)) * 12
       + extract(month from public.period_of(new.date)))
  ) > 1 then
    raise exception 'plan_date_too_far' using errcode = 'check_violation';
  end if;

  -- A copy comes from the Period just before. Set only on insert: it is fixed.
  if tg_op = 'INSERT' and new.copied_from is not null and not exists (
    select 1 from public.planned_items p
    where p.id = new.copied_from
      and p.period = (new.period - interval '1 month')::date
  ) then
    raise exception 'plan_copy_source' using errcode = 'check_violation';
  end if;

  -- Only active Categories and Reserves for a new item or a change of one. An
  -- item keeps its Category or Reserve when that is archived later. The row is
  -- locked first, so archiving it and planning with it take turns.
  if new.category_id is not null
    and (tg_op = 'INSERT' or new.category_id is distinct from old.category_id) then
    perform 1 from public.categories c where c.id = new.category_id for update;
    if exists (
      select 1 from public.categories c
      where c.id = new.category_id and c.archived_at is not null
    ) then
      raise exception 'category_archived' using errcode = 'check_violation';
    end if;
  end if;

  if new.reserve_id is not null
    and (tg_op = 'INSERT' or new.reserve_id is distinct from old.reserve_id) then
    perform 1 from public.reserves r where r.id = new.reserve_id for update;
    if exists (
      select 1 from public.reserves r
      where r.id = new.reserve_id and r.archived_at is not null
    ) then
      raise exception 'reserve_archived' using errcode = 'check_violation';
    end if;
  end if;

  return new;
end;
$$;

create trigger planned_items_guard
  before insert or update or delete on public.planned_items
  for each row execute function public.planned_items_guard();
