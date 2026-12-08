-- Partner avatar colours, and the Spender of an Expense.

-- Avatar colours ---------------------------------------------------------------

-- Each Partner has one of two fixed colours, never the other's. The keys match
-- the `--avatar-*` tokens in src/app/globals.css.
alter table public.partners
  add column avatar_color text
    constraint partners_avatar_color_check check (avatar_color in ('teal', 'amber'));

-- Existing Partners: teal for the first to join, amber for the second.
update public.partners p
set avatar_color = case ranked.position when 1 then 'teal' else 'amber' end
from (
  select user_id, row_number() over (order by created_at, user_id) as position
  from public.partners
) ranked
where ranked.user_id = p.user_id;

alter table public.partners
  alter column avatar_color set not null,
  add constraint partners_avatar_color_key unique (avatar_color);

-- A Partner added later (see docs/setup.md) gets the colour not yet taken.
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

create trigger partners_assign_avatar_color
  before insert on public.partners
  for each row execute function public.partners_assign_avatar_color();

-- Spender ----------------------------------------------------------------------

-- Whom an Expense is attributed to: a Partner, or null for the couple
-- ("Casal"). An Income never has one. It changes no total. Read it through
-- `spenderOf` in src/lib/transactions, so nothing interprets null by hand.
alter table public.transactions
  add column spender_id uuid references public.partners (user_id) on delete restrict,
  add constraint transactions_spender_only_on_expense check (
    kind = 'expense' or spender_id is null
  );

comment on column public.transactions.spender_id is
  'The Partner an Expense is attributed to; null on an Expense means the couple ("Casal").';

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

grant execute on function public.default_spender(uuid, uuid) to authenticated;

-- Expenses recorded before Spenders existed, by their current Category.
-- The guard trigger would touch `updated_at`, so it is paused meanwhile.
alter table public.transactions disable trigger transactions_guard;
update public.transactions
set spender_id = public.default_spender(category_id, created_by)
where kind = 'expense';
alter table public.transactions enable trigger transactions_guard;
