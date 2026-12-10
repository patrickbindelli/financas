-- Rules for Budgets. See openspec/changes/add-budgets/design.md.

-- Rules for every Budget write.
create function public.budgets_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  category public.categories;
  current_period date := public.period_of(public.today_in_sao_paulo());
  -- The same escape hatch as `planned_items_guard`, for test setup only.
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

  if tg_op = 'UPDATE' then
    new.created_at := old.created_at;
    new.updated_at := now();

    -- A Budget stays in its Period. Where it was copied from only becomes
    -- null, when the source Budget is deleted (`on delete set null`).
    if new.period is distinct from old.period
      or (new.copied_from is distinct from old.copied_from and new.copied_from is not null) then
      raise exception 'plan_item_fixed' using errcode = 'check_violation';
    end if;
  end if;

  -- A copy comes from the Period just before. Set only on insert: it is fixed.
  if tg_op = 'INSERT' and new.copied_from is not null and not exists (
    select 1 from public.budgets b
    where b.id = new.copied_from
      and b.period = (new.period - interval '1 month')::date
  ) then
    raise exception 'plan_copy_source' using errcode = 'check_violation';
  end if;

  -- Only active Variable Categories other than the Card bill's, for a new
  -- Budget or a change of Category. A Budget keeps its Category when that is
  -- archived or made Fixed later. The row is locked first, so changing the
  -- Category and budgeting it take turns.
  if tg_op = 'INSERT' or new.category_id is distinct from old.category_id then
    select * into category from public.categories c where c.id = new.category_id for update;
    if found then
      if category.archived_at is not null then
        raise exception 'category_archived' using errcode = 'check_violation';
      end if;
      if category.kind <> 'variable' then
        raise exception 'budget_category_fixed' using errcode = 'check_violation';
      end if;
      -- A Card bill is a Planned bill (ADR 0002).
      if category.is_card_bill then
        raise exception 'budget_category_card_bill' using errcode = 'check_violation';
      end if;
    end if;
  end if;

  return new;
end;
$$;
--> statement-breakpoint

create trigger budgets_guard
  before insert or update or delete on public.budgets
  for each row execute function public.budgets_guard();
--> statement-breakpoint

-- Categories -----------------------------------------------------------------

-- As in 0001_rules.sql, plus: a Category with a Budget in the Current or next
-- Period can't become Fixed or be archived. This update already holds the Category's row
-- lock, and `budgets_guard` takes it before checking, so the two take turns.
create or replace function public.categories_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  current_period date := public.period_of(public.today_in_sao_paulo());
begin
  new.name := btrim(new.name);

  if tg_op = 'UPDATE' then
    new.updated_at := now();
    if new.is_card_bill is distinct from old.is_card_bill then
      raise exception 'card_bill_protected' using errcode = 'check_violation';
    end if;

    if ((new.kind = 'fixed' and old.kind <> 'fixed')
        or (new.archived_at is not null and old.archived_at is null))
      and exists (
        select 1 from public.budgets b
        where b.category_id = new.id
          and b.period in (current_period, (current_period + interval '1 month')::date)
      ) then
      raise exception 'category_budgeted' using errcode = 'check_violation';
    end if;
  end if;

  if new.is_card_bill and (new.kind <> 'variable' or new.archived_at is not null) then
    raise exception 'card_bill_protected' using errcode = 'check_violation';
  end if;

  return new;
end;
$$;
