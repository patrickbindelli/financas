-- Transactions (Incomes and Expenses), the Opening balance, and the totals
-- built from them. See openspec/changes/add-transactions/design.md.

-- The Period a date falls in, held as the first day of the month it is named
-- after. A Period starts on the last day of the previous month, so the day
-- after the date tells which month's Period it is. `periodOf` in
-- src/lib/dates does the same; the integration tests check they agree.
create function public.period_of(on_date date)
returns date
language sql
immutable
set search_path = ''
as $$
  select date_trunc('month', on_date + 1)::date;
$$;

grant execute on function public.period_of(date) to authenticated;

-- Today's date in São Paulo, whatever the server's time zone.
create function public.today_in_sao_paulo()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'America/Sao_Paulo')::date;
$$;

-- Opening balance -------------------------------------------------------------

-- What the shared account held when the couple started using the app. The
-- `true` key allows one row at most.
create table public.opening_balance (
  id boolean primary key default true check (id),
  amount bigint not null,
  date date not null,
  updated_at timestamptz not null default now()
);

-- Transactions ----------------------------------------------------------------

create type public.transaction_kind as enum ('income', 'expense');

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  kind public.transaction_kind not null,
  -- Centavos. Refunds are negative Expenses (ADR 0004).
  amount bigint not null,
  date date not null,
  -- First day of the month the Period is named after. Filled in from `date`
  -- by the guard trigger unless a Partner moves it one Period either way.
  period date not null check (extract(day from period) = 1),
  description text check (description is null or btrim(description) <> ''),
  category_id uuid references public.categories (id) on delete restrict,
  earner_id uuid references public.partners (user_id) on delete restrict,
  created_by uuid not null references public.partners (user_id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint transactions_income_shape check (
    kind <> 'income'
    or (earner_id is not null and category_id is null and amount > 0)
  ),
  constraint transactions_expense_shape check (
    kind <> 'expense'
    or (category_id is not null and earner_id is null and amount <> 0)
  )
);

create index transactions_period_idx on public.transactions (period, date desc);
create index transactions_category_idx on public.transactions (category_id);

-- Rules for every Transaction write. SECURITY DEFINER so they read the
-- Opening balance and Categories the same way whoever is writing; Row Level
-- Security still decides who may write at all.
create function public.transactions_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  opening_date date;
begin
  if tg_op = 'INSERT' then
    new.created_by := coalesce((select auth.uid()), new.created_by);
  else
    new.created_by := old.created_by;
    new.created_at := old.created_at;
    new.updated_at := now();
  end if;

  new.description := nullif(btrim(new.description), '');

  if new.date > public.today_in_sao_paulo() then
    raise exception 'transaction_future_date' using errcode = 'check_violation';
  end if;

  select ob.date into opening_date from public.opening_balance ob;
  if not found then
    raise exception 'opening_balance_missing' using errcode = 'check_violation';
  end if;
  if new.date < opening_date then
    raise exception 'transaction_before_opening_balance' using errcode = 'check_violation';
  end if;

  -- A null Period follows the date. A Period that is given is kept, even on an
  -- update that changes the date: only the client knows whether it was chosen.
  if new.period is null then
    new.period := public.period_of(new.date);
  end if;
  if abs(
    (extract(year from new.period) * 12 + extract(month from new.period))
    - (extract(year from public.period_of(new.date)) * 12
       + extract(month from public.period_of(new.date)))
  ) > 1 then
    raise exception 'transaction_period_too_far' using errcode = 'check_violation';
  end if;
  -- Nothing can be filed before the Opening balance, which already counts it.
  if new.period < public.period_of(opening_date) then
    raise exception 'transaction_period_before_opening_balance' using errcode = 'check_violation';
  end if;

  -- Only active Categories for new Expenses or a change of Category. An
  -- Expense keeps its Category when that Category is archived later.
  if new.category_id is not null
    and (tg_op = 'INSERT' or new.category_id is distinct from old.category_id)
    and exists (
      select 1 from public.categories c
      where c.id = new.category_id and c.archived_at is not null
    ) then
    raise exception 'category_archived' using errcode = 'check_violation';
  end if;

  return new;
end;
$$;

create trigger transactions_guard
  before insert or update on public.transactions
  for each row execute function public.transactions_guard();

-- The Opening balance date can't be in the future, after any Transaction, or in
-- a Period later than any Transaction's.
create function public.opening_balance_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.updated_at := now();

  if new.date > public.today_in_sao_paulo() then
    raise exception 'opening_balance_future_date' using errcode = 'check_violation';
  end if;

  if exists (
    select 1 from public.transactions t
    where t.date < new.date or t.period < public.period_of(new.date)
  ) then
    raise exception 'opening_balance_after_transactions' using errcode = 'check_violation';
  end if;

  return new;
end;
$$;

create trigger opening_balance_guard
  before insert or update on public.opening_balance
  for each row execute function public.opening_balance_guard();

-- Row Level Security ----------------------------------------------------------

alter table public.opening_balance enable row level security;
alter table public.transactions enable row level security;

create policy "Partners read the opening balance"
  on public.opening_balance for select
  to authenticated
  using ((select public.is_partner()));

create policy "Partners set the opening balance"
  on public.opening_balance for insert
  to authenticated
  with check ((select public.is_partner()));

create policy "Partners change the opening balance"
  on public.opening_balance for update
  to authenticated
  using ((select public.is_partner()))
  with check ((select public.is_partner()));

-- Like Categories: a delete attempt fails loudly instead of matching no rows.
revoke delete on public.opening_balance from anon, authenticated;

create policy "Partners read transactions"
  on public.transactions for select
  to authenticated
  using ((select public.is_partner()));

create policy "Partners record transactions"
  on public.transactions for insert
  to authenticated
  with check ((select public.is_partner()));

create policy "Partners change transactions"
  on public.transactions for update
  to authenticated
  using ((select public.is_partner()))
  with check ((select public.is_partner()));

create policy "Partners delete transactions"
  on public.transactions for delete
  to authenticated
  using ((select public.is_partner()));

-- Totals ----------------------------------------------------------------------
-- Every total sums the signed amounts here, so a refund lowers Expenses
-- wherever it is counted (ADR 0004). SECURITY INVOKER keeps RLS in force.

-- A Transaction's effect on the shared account: Incomes add, Expenses take.
create function public.signed_amount(kind public.transaction_kind, amount bigint)
returns bigint
language sql
immutable
set search_path = ''
as $$
  select case kind when 'income' then amount else -amount end;
$$;

create view public.period_totals
with (security_invoker = true) as
select
  period,
  coalesce(sum(amount) filter (where kind = 'income'), 0)::bigint as income,
  coalesce(sum(amount) filter (where kind = 'expense'), 0)::bigint as expenses,
  coalesce(sum(public.signed_amount(kind, amount)), 0)::bigint as leftover
from public.transactions
group by period;

create view public.expected_balance
with (security_invoker = true) as
select
  (ob.amount + coalesce(
    (select sum(public.signed_amount(t.kind, t.amount)) from public.transactions t),
    0
  ))::bigint as amount
from public.opening_balance ob;

-- How many Expenses each Category has, to offer the most used first.
create view public.category_use
with (security_invoker = true) as
select category_id, count(*)::integer as uses
from public.transactions
where kind = 'expense'
group by category_id;
