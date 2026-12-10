-- Categories, Reserves and the Opening balance are archived or changed, never
-- deleted: Transactions, Balance adjustments and Planned items refer to them.
-- A Partner's delete is refused. The database owner acting for nobody (test
-- cleanup, a restore) can still delete, as Supabase's service role could.
create function public.refuse_partner_delete() returns trigger
language plpgsql as $$
begin
  if public.acting_partner() is not null then
    raise exception 'delete_refused' using errcode = 'insufficient_privilege';
  end if;
  return old;
end;
$$;
--> statement-breakpoint
create trigger categories_no_delete before delete on public.categories
  for each row execute function public.refuse_partner_delete();
--> statement-breakpoint
create trigger reserves_no_delete before delete on public.reserves
  for each row execute function public.refuse_partner_delete();
--> statement-breakpoint
create trigger opening_balance_no_delete before delete on public.opening_balance
  for each row execute function public.refuse_partner_delete();
