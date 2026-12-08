-- Past Expense descriptions to suggest while typing one, each with the
-- Category of its most recent use, most recently used first. Descriptions
-- that differ only in case count as one, spelt as last typed. Matching
-- happens in the browser (`suggestDescriptions` in src/lib/transactions).
-- SECURITY INVOKER keeps RLS in force.
create view public.description_suggestions
with (security_invoker = true) as
select description, category_id, date as last_used
from (
  select distinct on (lower(description))
    description, category_id, date, created_at
  from public.transactions
  where kind = 'expense' and description is not null
  order by lower(description), date desc, created_at desc
) latest
order by date desc, created_at desc;
