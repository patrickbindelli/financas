-- Contributions and Withdrawals are Transactions. The new enum values get a
-- migration of their own: Postgres can't use a value in the transaction that
-- added it. See openspec/changes/add-reserves/design.md.
alter type public.transaction_kind add value 'contribution';
alter type public.transaction_kind add value 'withdrawal';
