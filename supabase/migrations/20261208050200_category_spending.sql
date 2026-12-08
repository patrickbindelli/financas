-- A Period's spending in each Category: the sum of its Expenses there, with
-- refunds counted as negative Expenses (ADR 0004). Ordering and folding into
-- "Outras" happen in `rankSpending` in src/lib/transactions. SECURITY INVOKER
-- keeps RLS in force, like `period_totals`.
create view public.category_spending
with (security_invoker = true) as
select period, category_id, sum(amount)::bigint as amount
from public.transactions
where kind = 'expense'
group by period, category_id;
