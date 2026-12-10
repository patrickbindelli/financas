-- The link between a Planned item and the Transaction that fulfils it. See
-- openspec/changes/add-plan/design.md › The link is `transactions.planned_item_id`.

-- Unique, so the link is one-to-one. Deleting the Transaction ends the link
-- with it; deleting the item keeps the Transaction.
alter table public.transactions
  add column planned_item_id uuid unique
    references public.planned_items (id) on delete set null;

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

-- Checks a Transaction's link, under a lock on its Planned item, so changing
-- the item and linking to it take turns. A new link that doesn't qualify is
-- refused. An existing link that no longer qualifies ends, and the
-- Transaction's own change is saved: that's how a moved or re-kinded
-- Transaction stops fulfilling its item. SECURITY DEFINER for the same reason
-- as `transactions_guard`.
create function public.transactions_plan_link()
returns trigger
language plpgsql
security definer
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

-- Triggers fire in name order: after `transactions_guard`, which fills in the
-- Period this needs.
create trigger transactions_plan_link
  before insert or update on public.transactions
  for each row execute function public.transactions_plan_link();

-- A linked contribution keeps its Reserve: the Contribution fulfilling it goes
-- to that one. Postgres holds this item's row lock during the update, and
-- `transactions_plan_link` takes the same lock, so the two take turns. Fires
-- after `planned_items_guard`, in name order.
create function public.planned_items_link_guard()
returns trigger
language plpgsql
security definer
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

create trigger planned_items_link_guard
  before update of reserve_id on public.planned_items
  for each row
  when (new.reserve_id is distinct from old.reserve_id)
  execute function public.planned_items_link_guard();
