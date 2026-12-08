-- Reserves: the pots of money the couple sets aside, their Contributions and
-- Withdrawals (Transactions), and their Balance adjustments. See
-- openspec/changes/add-reserves/design.md.

-- Reserves ---------------------------------------------------------------------

create table public.reserves (
  id uuid primary key default gen_random_uuid(),
  name text not null check (name <> ''),
  -- The same keys as `categories` (src/lib/categories/appearance.ts). The
  -- appearance test in categories-db.test.ts saves every one on a Reserve too.
  color text not null default 'slate'
    constraint reserves_color_check check (color in ('slate', 'red', 'orange', 'amber', 'yellow', 'green', 'teal', 'cyan', 'blue', 'violet', 'purple', 'pink')),
  icon text not null default 'piggy-bank'
    constraint reserves_icon_check check (icon in (
      'tag', 'house', 'zap', 'heart-pulse', 'graduation-cap', 'repeat', 'shield', 'landmark', 'credit-card', 'shopping-cart', 'utensils', 'car', 'bus', 'fuel', 'plane', 'pill', 'party-popper', 'gamepad-2', 'film', 'music', 'coffee', 'wrench', 'wifi', 'smartphone', 'shirt', 'scissors', 'dumbbell', 'book-open', 'baby', 'paw-print', 'gift', 'sprout', 'briefcase', 'piggy-bank', 'ellipsis'
    )),
  -- Centavos held before the app tracked the Reserve, counted as held since
  -- the Opening balance date. Not a Contribution: it never touches the shared
  -- account.
  starting_balance bigint not null default 0 check (starting_balance >= 0),
  -- Reserves are archived once empty, never deleted.
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Active names are unique, ignoring case. Names are stored trimmed (see trigger).
create unique index reserves_active_name_key
  on public.reserves (lower(name))
  where archived_at is null;

-- Trims names, refuses a Reserve while there is no Opening balance (the
-- Starting balance counts as held since its date), archives a Reserve only
-- once it is empty, and keeps an archived Reserve's balance at zero: its
-- Starting balance can't change until it is restored. SECURITY DEFINER so it reads the Opening balance and the
-- balance whoever is writing; RLS still decides who may write.
create function public.reserves_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.name := btrim(new.name);

  if tg_op = 'INSERT' then
    if not exists (select 1 from public.opening_balance) then
      raise exception 'opening_balance_missing' using errcode = 'check_violation';
    end if;
    -- A Reserve is archived after it is created, once it is empty.
    if new.archived_at is not null then
      raise exception 'reserve_archived' using errcode = 'check_violation';
    end if;
  else
    if old.archived_at is not null and new.archived_at is not null
      and new.starting_balance is distinct from old.starting_balance then
      raise exception 'reserve_archived' using errcode = 'check_violation';
    end if;

    new.created_at := old.created_at;
    new.updated_at := now();

    if new.archived_at is not null and old.archived_at is null
      and (
        select rb.balance - old.starting_balance + new.starting_balance
        from public.reserve_balances rb
        where rb.reserve_id = new.id
      ) <> 0 then
      raise exception 'reserve_not_empty' using errcode = 'check_violation';
    end if;
  end if;

  return new;
end;
$$;

create trigger reserves_guard
  before insert or update on public.reserves
  for each row execute function public.reserves_guard();

alter table public.reserves enable row level security;

create policy "Partners read reserves"
  on public.reserves for select
  to authenticated
  using ((select public.is_partner()));

create policy "Partners create reserves"
  on public.reserves for insert
  to authenticated
  with check ((select public.is_partner()));

create policy "Partners change reserves"
  on public.reserves for update
  to authenticated
  using ((select public.is_partner()))
  with check ((select public.is_partner()));

-- Like Categories: a delete attempt fails loudly instead of matching no rows.
revoke delete on public.reserves from anon, authenticated;

-- Contributions and Withdrawals ----------------------------------------------

-- Both belong to a Reserve and to the couple: a positive amount, and no
-- Category, Earner or Spender. Incomes and Expenses never have a Reserve.
alter table public.transactions
  add column reserve_id uuid references public.reserves (id) on delete restrict,
  add constraint transactions_reserve_shape check (
    kind not in ('contribution', 'withdrawal')
    or (
      reserve_id is not null and amount > 0
      and category_id is null and earner_id is null and spender_id is null
    )
  ),
  add constraint transactions_reserve_only_on_moves check (
    kind in ('contribution', 'withdrawal') or reserve_id is null
  );

create index transactions_reserve_idx on public.transactions (reserve_id);

-- An archived Reserve's balance is frozen at zero. Only active Reserves take
-- new Contributions and Withdrawals, or one moved in from another Reserve. One
-- whose Reserve is archived keeps it: its date, Period and description can
-- still change, but it can't be deleted, moved out, or change kind or amount,
-- each of which would change the archived Reserve's balance.
--
-- The Reserve rows are locked first, as `assert_reserve_not_negative` does, so
-- archiving a Reserve and moving money in or out of it take turns: whichever
-- comes second sees the other.
create function public.transactions_reserve_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  touches_old boolean := tg_op <> 'INSERT' and old.reserve_id is not null and (
    tg_op = 'DELETE'
    or new.reserve_id is distinct from old.reserve_id
    or new.amount is distinct from old.amount
    or new.kind is distinct from old.kind
  );
  touches_new boolean := tg_op <> 'DELETE' and new.reserve_id is not null and (
    tg_op = 'INSERT'
    or new.reserve_id is distinct from old.reserve_id
    or new.amount is distinct from old.amount
    or new.kind is distinct from old.kind
  );
begin
  -- Locked in id order, so two moves between the same Reserves can't deadlock.
  perform 1 from public.reserves r
  where r.id in (
    case when touches_old then old.reserve_id end,
    case when touches_new then new.reserve_id end
  )
  order by r.id
  for update;

  if exists (
    select 1 from public.reserves r
    where r.archived_at is not null
      and (
        (touches_old and r.id = old.reserve_id)
        or (touches_new and r.id = new.reserve_id)
      )
  ) then
    raise exception 'reserve_archived' using errcode = 'check_violation';
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

-- Triggers fire in name order: after `transactions_guard`, so the date rules
-- report first, as they do for an Expense.
create trigger transactions_reserve_guard
  before insert or update or delete on public.transactions
  for each row execute function public.transactions_reserve_guard();

-- Balance adjustments ---------------------------------------------------------

-- A dated correction for yields or losses: the difference between the real
-- balance a Partner saw and the one the app had. No Period, by design: it
-- touches neither the shared account nor any Leftover.
create table public.balance_adjustments (
  id uuid primary key default gen_random_uuid(),
  reserve_id uuid not null references public.reserves (id) on delete restrict,
  -- Centavos: positive for a yield, negative for a loss.
  amount bigint not null check (amount <> 0),
  date date not null,
  created_by uuid not null references public.partners (user_id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index balance_adjustments_reserve_idx on public.balance_adjustments (reserve_id);

-- The Transaction date rules, the Recorder, and no write at all to an archived
-- Reserve. The Reserve rows are locked first, as `transactions_reserve_guard`
-- does, so archiving and adjusting take turns. SECURITY DEFINER for the same
-- reason as `transactions_guard`.
create function public.balance_adjustments_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  opening_date date;
begin
  -- Locked in id order, so two writes on the same Reserves can't deadlock.
  perform 1 from public.reserves r
  where r.id in (
    case when tg_op <> 'DELETE' then new.reserve_id end,
    case when tg_op <> 'INSERT' then old.reserve_id end
  )
  order by r.id
  for update;

  if exists (
    select 1 from public.reserves r
    where r.archived_at is not null
      and (
        (tg_op <> 'DELETE' and r.id = new.reserve_id)
        or (tg_op <> 'INSERT' and r.id = old.reserve_id)
      )
  ) then
    raise exception 'reserve_archived' using errcode = 'check_violation';
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;

  if tg_op = 'INSERT' then
    new.created_by := coalesce((select auth.uid()), new.created_by);
  else
    new.created_by := old.created_by;
    new.created_at := old.created_at;
    new.updated_at := now();
  end if;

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

  return new;
end;
$$;

create trigger balance_adjustments_guard
  before insert or update or delete on public.balance_adjustments
  for each row execute function public.balance_adjustments_guard();

alter table public.balance_adjustments enable row level security;

create policy "Partners read balance adjustments"
  on public.balance_adjustments for select
  to authenticated
  using ((select public.is_partner()));

create policy "Partners record balance adjustments"
  on public.balance_adjustments for insert
  to authenticated
  with check ((select public.is_partner()));

create policy "Partners change balance adjustments"
  on public.balance_adjustments for update
  to authenticated
  using ((select public.is_partner()))
  with check ((select public.is_partner()));

create policy "Partners delete balance adjustments"
  on public.balance_adjustments for delete
  to authenticated
  using ((select public.is_partner()));

-- The Opening balance date can't be later than any Balance adjustment either.
create or replace function public.opening_balance_guard()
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

  if exists (select 1 from public.balance_adjustments a where a.date < new.date) then
    raise exception 'opening_balance_after_adjustments' using errcode = 'check_violation';
  end if;

  return new;
end;
$$;

-- Balances -------------------------------------------------------------------

-- What each Reserve holds now: its Starting balance plus its Contributions,
-- minus its Withdrawals, plus its Balance adjustments. Every screen reads
-- balances here, and so does the rule that keeps them from going below zero.
-- SECURITY INVOKER keeps RLS in force.
create view public.reserve_balances
with (security_invoker = true) as
select
  r.id as reserve_id,
  (
    r.starting_balance
    + coalesce((
      select sum(case t.kind when 'contribution' then t.amount else -t.amount end)
      from public.transactions t
      where t.reserve_id = r.id
    ), 0)
    + coalesce((
      select sum(a.amount) from public.balance_adjustments a where a.reserve_id = r.id
    ), 0)
  )::bigint as balance
from public.reserves r;

-- The balance never goes below zero ------------------------------------------

-- Locks the Reserve, then refuses the write that caused this if the Reserve's
-- current balance is now below zero. Only the balance after every movement
-- counts, not the running balance on earlier dates. The lock makes two
-- Partners withdrawing at the same moment take turns, so the second sees the
-- first's Withdrawal.
create function public.assert_reserve_not_negative(reserve_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if reserve_id is null then
    return;
  end if;

  perform 1 from public.reserves r where r.id = assert_reserve_not_negative.reserve_id for update;

  if (
    select rb.balance from public.reserve_balances rb
    where rb.reserve_id = assert_reserve_not_negative.reserve_id
  ) < 0 then
    raise exception 'reserve_negative_balance' using errcode = 'check_violation';
  end if;
end;
$$;

revoke execute on function public.assert_reserve_not_negative(uuid) from public, anon, authenticated;

-- Contributions and Withdrawals: both the Reserve a row is in and the one it
-- left, so moving or deleting one is checked too.
create function public.transactions_reserve_balance()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op <> 'INSERT' then
    perform public.assert_reserve_not_negative(old.reserve_id);
  end if;
  if tg_op = 'INSERT'
    or (tg_op = 'UPDATE' and new.reserve_id is distinct from old.reserve_id) then
    perform public.assert_reserve_not_negative(new.reserve_id);
  end if;
  return null;
end;
$$;

create trigger transactions_reserve_balance
  after insert or update or delete on public.transactions
  for each row execute function public.transactions_reserve_balance();

create function public.balance_adjustments_balance()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op <> 'INSERT' then
    perform public.assert_reserve_not_negative(old.reserve_id);
  end if;
  if tg_op = 'INSERT'
    or (tg_op = 'UPDATE' and new.reserve_id is distinct from old.reserve_id) then
    perform public.assert_reserve_not_negative(new.reserve_id);
  end if;
  return null;
end;
$$;

create trigger balance_adjustments_balance
  after insert or update or delete on public.balance_adjustments
  for each row execute function public.balance_adjustments_balance();

create function public.reserves_balance()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.assert_reserve_not_negative(new.id);
  return null;
end;
$$;

create trigger reserves_balance
  after update of starting_balance on public.reserves
  for each row execute function public.reserves_balance();

-- Totals ---------------------------------------------------------------------

-- A Transaction's effect on the shared account: Incomes and Withdrawals add,
-- Expenses and Contributions take. Every total sums this (ADR 0004), so the
-- Leftover and the Expected balance count Reserves with no other change.
create or replace function public.signed_amount(kind public.transaction_kind, amount bigint)
returns bigint
language sql
immutable
set search_path = ''
as $$
  select case when kind in ('income', 'withdrawal') then amount else -amount end;
$$;

-- `reserves` is the Period's net Contributions: Contributions less Withdrawals.
-- Spending by Category keeps counting Expenses only.
create or replace view public.period_totals
with (security_invoker = true) as
select
  period,
  coalesce(sum(amount) filter (where kind = 'income'), 0)::bigint as income,
  coalesce(sum(amount) filter (where kind = 'expense'), 0)::bigint as expenses,
  coalesce(sum(public.signed_amount(kind, amount)), 0)::bigint as leftover,
  coalesce(
    sum(case kind when 'contribution' then amount when 'withdrawal' then -amount end),
    0
  )::bigint as reserves
from public.transactions
group by period;

-- Recording a Balance adjustment ---------------------------------------------

-- Stores the difference between the real balance a Partner saw at the bank and
-- the Reserve's balance at this moment. The Reserve is locked first, so a
-- Contribution or Withdrawal saved at the same time can't make the difference
-- stale. SECURITY INVOKER: Row Level Security decides who may see the Reserve
-- and record the adjustment, and `balance_adjustments_guard` applies its rules.
create function public.record_balance_adjustment(
  reserve_id uuid,
  real_balance bigint,
  on_date date
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  current_balance bigint;
  adjustment_id uuid;
begin
  perform 1 from public.reserves r
  where r.id = record_balance_adjustment.reserve_id
  for update;
  if not found then
    raise exception 'reserve_missing' using errcode = 'no_data_found';
  end if;

  select rb.balance into current_balance
  from public.reserve_balances rb
  where rb.reserve_id = record_balance_adjustment.reserve_id;

  if real_balance = current_balance then
    raise exception 'adjustment_unchanged' using errcode = 'check_violation';
  end if;

  insert into public.balance_adjustments (reserve_id, amount, date)
  values (record_balance_adjustment.reserve_id, real_balance - current_balance, on_date)
  returning id into adjustment_id;

  return adjustment_id;
end;
$$;

revoke execute on function public.record_balance_adjustment(uuid, bigint, date) from public, anon;
grant execute on function public.record_balance_adjustment(uuid, bigint, date) to authenticated;
