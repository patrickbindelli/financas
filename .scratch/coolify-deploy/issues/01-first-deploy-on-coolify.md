# First deploy on Coolify

Status: ready-for-human

Moved out of the `self-hosted-postgres` change (task 6.2) when it was archived on 2026-12-10, so the change could close before the deploy happened.

## Steps

Follow `docs/setup.md`:

- Deploy on Coolify.
- Create both accounts with `partner:create`.
- Sign in on a phone.
- Check that a connection to Postgres from outside the server is refused.
- Do one backup and restore.

## Afterwards

Shut down the Vercel project and the hosted Supabase project by hand.
