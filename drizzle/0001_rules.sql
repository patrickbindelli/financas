-- Every database rule: guards, balance checks, defaults, Plan links, and the
-- views the app reads totals from. Ported from the earlier migrations in their
-- order, each object in its final form. Statements are separated by
-- breakpoints because the migrator sends them one at a time.
--
-- The acting Partner comes from the transaction setting `app.partner_id`,
-- which `runAsPartner` in src/db/partner.ts sets. See
-- openspec/changes/self-hosted-postgres/design.md.

-- The Partner the current transaction acts for, or null when none is set
-- (test setup and scripts). Triggers read the Recorder and the default Spender
-- from it, so they never trust what the app sends.
create function public.acting_partner()
returns uuid
language sql
stable
set search_path = ''
as $$
  select nullif(current_setting('app.partner_id', true), '')::uuid;
$$;
--> statement-breakpoint

-- Categories -----------------------------------------------------------------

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
--> statement-breakpoint

create trigger categories_guard
  before insert or update on public.categories
  for each row execute function public.categories_guard();
--> statement-breakpoint

-- Dates ----------------------------------------------------------------------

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
--> statement-breakpoint

-- Today's date in São Paulo, whatever the server's time zone.
create function public.today_in_sao_paulo()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'America/Sao_Paulo')::date;
$$;
--> statement-breakpoint

-- Transactions and the Opening balance ---------------------------------------

-- Rules for every Transaction write. The Recorder is the acting Partner,
-- whatever the write sent.
create function public.transactions_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  opening_date date;
begin
  if tg_op = 'INSERT' then
    new.created_by := coalesce(public.acting_partner(), new.created_by);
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
--> statement-breakpoint

create trigger transactions_guard
  before insert or update on public.transactions
  for each row execute function public.transactions_guard();
--> statement-breakpoint

-- The Opening balance date can't be in the future, after any Transaction or
-- Balance adjustment, or in a Period later than any Transaction's.
create function public.opening_balance_guard()
returns trigger
language plpgsql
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
--> statement-breakpoint

create trigger opening_balance_guard
  before insert or update on public.opening_balance
  for each row execute function public.opening_balance_guard();
--> statement-breakpoint

-- Totals ---------------------------------------------------------------------
-- Every total sums the signed amounts here, so a refund lowers Expenses
-- wherever it is counted (ADR 0004).

-- A Transaction's effect on the shared account: Incomes and Withdrawals add,
-- Expenses and Contributions take. Every total sums this (ADR 0004), so the
-- Leftover and the Expected balance count Reserves with no other change.
create function public.signed_amount(kind public.transaction_kind, amount bigint)
returns bigint
language sql
immutable
set search_path = ''
as $$
  select case when kind in ('income', 'withdrawal') then amount else -amount end;
$$;
--> statement-breakpoint

-- `reserves` is the Period's net Contributions: Contributions less Withdrawals.
-- Spending by Category keeps counting Expenses only.
create view public.period_totals as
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
--> statement-breakpoint

create view public.expected_balance as
select
  (ob.amount + coalesce(
    (select sum(public.signed_amount(t.kind, t.amount)) from public.transactions t),
    0
  ))::bigint as amount
from public.opening_balance ob;
--> statement-breakpoint

-- How many Expenses each Category has, to offer the most used first.
create view public.category_use as
select category_id, count(*)::integer as uses
from public.transactions
where kind = 'expense'
group by category_id;
--> statement-breakpoint

-- Partner avatar colours -----------------------------------------------------

-- A Partner added without a colour gets the one not yet taken.
create function public.partners_assign_avatar_color()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.avatar_color is null then
    select c.color into new.avatar_color
    from (values (1, 'teal'), (2, 'amber')) as c (position, color)
    where not exists (select 1 from public.partners p where p.avatar_color = c.color)
    order by c.position
    limit 1;
  end if;
  return new;
end;
$$;
--> statement-breakpoint

create trigger partners_assign_avatar_color
  before insert on public.partners
  for each row execute function public.partners_assign_avatar_color();
--> statement-breakpoint

-- Spender --------------------------------------------------------------------

comment on column public.transactions.spender_id is
  'The Partner an Expense is attributed to; null on an Expense means the couple ("Casal").';
--> statement-breakpoint

-- The default Spender: the Recorder for a Variable Category other than the
-- Card bill, the couple (null) otherwise. `defaultSpender` in
-- src/lib/transactions applies the same rule in the forms.
create function public.default_spender(category_id uuid, recorder uuid)
returns uuid
language sql
stable
set search_path = ''
as $$
  select case
    when c.kind = 'variable' and not c.is_card_bill then recorder
    else null
  end
  from public.categories c
  where c.id = default_spender.category_id;
$$;
--> statement-breakpoint

-- A new Transaction recorded without a Spender gets the default. Null already
-- means the couple, so an omitted Spender arrives as this placeholder, which no
-- Partner has; the trigger replaces it before the row is checked or stored.
create function public.transactions_default_spender()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.spender_id = '00000000-0000-0000-0000-000000000000' then
    new.spender_id := case
      when new.kind = 'expense'
        then public.default_spender(new.category_id, coalesce(public.acting_partner(), new.created_by))
      else null
    end;
  end if;
  return new;
end;
$$;
--> statement-breakpoint

-- Named to run before `transactions_guard`: triggers fire in name order.
create trigger transactions_default_spender
  before insert or update on public.transactions
  for each row execute function public.transactions_default_spender();
--> statement-breakpoint

-- A Period's spending in each Category: the sum of its Expenses there, with
-- refunds counted as negative Expenses (ADR 0004). Ordering and folding into
-- "Outras" happen in `rankSpending` in src/lib/transactions.
create view public.category_spending as
select period, category_id, sum(amount)::bigint as amount
from public.transactions
where kind = 'expense'
group by period, category_id;
--> statement-breakpoint

-- Past Expense descriptions to suggest while typing one, each with the
-- Category of its most recent use, most recently used first. Descriptions
-- that differ only in case count as one, spelt as last typed. Matching
-- happens in the browser (`suggestDescriptions` in src/lib/transactions).
create view public.description_suggestions as
select description, category_id, date as last_used
from (
  select distinct on (lower(description))
    description, category_id, date, created_at
  from public.transactions
  where kind = 'expense' and description is not null
  order by lower(description), date desc, created_at desc
) latest
order by date desc, created_at desc;
--> statement-breakpoint

-- Reserves -------------------------------------------------------------------

-- Trims names, refuses a Reserve while there is no Opening balance (the
-- Starting balance counts as held since its date), archives a Reserve only
-- once it is empty, and keeps an archived Reserve's balance at zero: its
-- Starting balance can't change until it is restored.
create function public.reserves_guard()
returns trigger
language plpgsql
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
--> statement-breakpoint

create trigger reserves_guard
  before insert or update on public.reserves
  for each row execute function public.reserves_guard();
--> statement-breakpoint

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
--> statement-breakpoint

-- Triggers fire in name order: after `transactions_guard`, so the date rules
-- report first, as they do for an Expense.
create trigger transactions_reserve_guard
  before insert or update or delete on public.transactions
  for each row execute function public.transactions_reserve_guard();
--> statement-breakpoint

-- The Transaction date rules, the Recorder, and no write at all to an archived
-- Reserve. The Reserve rows are locked first, as `transactions_reserve_guard`
-- does, so archiving and adjusting take turns.
create function public.balance_adjustments_guard()
returns trigger
language plpgsql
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
    new.created_by := coalesce(public.acting_partner(), new.created_by);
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
--> statement-breakpoint

create trigger balance_adjustments_guard
  before insert or update or delete on public.balance_adjustments
  for each row execute function public.balance_adjustments_guard();
--> statement-breakpoint

-- What each Reserve holds now: its Starting balance plus its Contributions,
-- minus its Withdrawals, plus its Balance adjustments. Every screen reads
-- balances here, and so does the rule that keeps them from going below zero.
create view public.reserve_balances as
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
--> statement-breakpoint

-- Locks the Reserve, then refuses the write that caused this if the Reserve's
-- current balance is now below zero. Only the balance after every movement
-- counts, not the running balance on earlier dates. The lock makes two
-- Partners withdrawing at the same moment take turns, so the second sees the
-- first's Withdrawal.
create function public.assert_reserve_not_negative(reserve_id uuid)
returns void
language plpgsql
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
--> statement-breakpoint

-- Contributions and Withdrawals: both the Reserve a row is in and the one it
-- left, so moving or deleting one is checked too.
create function public.transactions_reserve_balance()
returns trigger
language plpgsql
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
--> statement-breakpoint

create trigger transactions_reserve_balance
  after insert or update or delete on public.transactions
  for each row execute function public.transactions_reserve_balance();
--> statement-breakpoint

create function public.balance_adjustments_balance()
returns trigger
language plpgsql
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
--> statement-breakpoint

create trigger balance_adjustments_balance
  after insert or update or delete on public.balance_adjustments
  for each row execute function public.balance_adjustments_balance();
--> statement-breakpoint

create function public.reserves_balance()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  perform public.assert_reserve_not_negative(new.id);
  return null;
end;
$$;
--> statement-breakpoint

create trigger reserves_balance
  after update of starting_balance on public.reserves
  for each row execute function public.reserves_balance();
--> statement-breakpoint

-- Stores the difference between the real balance a Partner saw at the bank and
-- the Reserve's balance at this moment. The Reserve is locked first, so a
-- Contribution or Withdrawal saved at the same time can't make the difference
-- stale. `balance_adjustments_guard` applies its rules and sets the Recorder.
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
--> statement-breakpoint

-- The Plan -------------------------------------------------------------------

-- Rules for every Planned item write.
create function public.planned_items_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  current_period date := public.period_of(public.today_in_sao_paulo());
  -- Test setup and cleanup set `app.skip_plan_window`, never the app, because
  -- they need items in past Periods. Every other rule still applies to them.
  window_applies boolean := coalesce(current_setting('app.skip_plan_window', true), '') <> 'on';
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
--> statement-breakpoint

create trigger planned_items_guard
  before insert or update or delete on public.planned_items
  for each row execute function public.planned_items_guard();
--> statement-breakpoint

-- Whether a Transaction can fulfil a Planned item: the same kind, counting
-- toward the item's Period, and for a contribution the same Reserve. A refund
-- never fulfils a bill.
create function public.transaction_fulfils(
  t public.transactions,
  p public.planned_items
)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select t.period = p.period and case p.kind
    when 'income' then t.kind = 'income'
    when 'bill' then t.kind = 'expense' and t.amount > 0
    when 'contribution' then t.kind = 'contribution' and t.reserve_id = p.reserve_id
  end;
$$;
--> statement-breakpoint

-- Checks a Transaction's link, under a lock on its Planned item, so changing
-- the item and linking to it take turns. A new link that doesn't qualify is
-- refused. An existing link that no longer qualifies ends, and the
-- Transaction's own change is saved: that's how a moved or re-kinded
-- Transaction stops fulfilling its item.
create function public.transactions_plan_link()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  item public.planned_items;
  is_new_link boolean := tg_op = 'INSERT'
    or new.planned_item_id is distinct from old.planned_item_id;
begin
  if new.planned_item_id is null then
    return new;
  end if;

  -- A Transaction fulfils one item at a time: moving its link to another item
  -- means unlinking first.
  if tg_op = 'UPDATE' and old.planned_item_id is not null and is_new_link then
    raise exception 'plan_link_taken' using errcode = 'check_violation';
  end if;

  select * into item from public.planned_items p
  where p.id = new.planned_item_id
  for update;
  if not found then
    -- The foreign key reports it.
    return new;
  end if;

  if public.transaction_fulfils(new, item) then
    if is_new_link and item.period < public.period_of(public.today_in_sao_paulo()) then
      raise exception 'plan_period_closed' using errcode = 'check_violation';
    end if;
    return new;
  end if;

  if is_new_link then
    raise exception 'plan_link_mismatch' using errcode = 'check_violation';
  end if;
  new.planned_item_id := null;
  return new;
end;
$$;
--> statement-breakpoint

-- Triggers fire in name order: after `transactions_guard`, which fills in the
-- Period this needs.
create trigger transactions_plan_link
  before insert or update on public.transactions
  for each row execute function public.transactions_plan_link();
--> statement-breakpoint

-- A linked contribution keeps its Reserve: the Contribution fulfilling it goes
-- to that one. Postgres holds this item's row lock during the update, and
-- `transactions_plan_link` takes the same lock, so the two take turns. Fires
-- after `planned_items_guard`, in name order.
create function public.planned_items_link_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.transactions t
    where t.planned_item_id = new.id
      and not public.transaction_fulfils(t, new)
  ) then
    raise exception 'plan_link_mismatch' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
--> statement-breakpoint

create trigger planned_items_link_guard
  before update of reserve_id on public.planned_items
  for each row
  when (new.reserve_id is distinct from old.reserve_id)
  execute function public.planned_items_link_guard();
