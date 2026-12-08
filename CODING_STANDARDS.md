# Coding standards

Judgement calls for review. Rules a linter can check live in `eslint.config.mjs` instead.

## Failures come back as results

A domain module (`src/lib/<module>/`) returns `{ ok: false, error }` for every failure a Partner can trigger, including database errors it doesn't recognise: log those and return `messages.unexpected`. Server Actions pass the result to the form. A thrown error should mean a bug in the app, not a refusal from the database.

## Everything a Partner reads is pt-BR

This covers error and validation messages too: give every zod check that can fail on user input its own message from `src/lib/messages.ts`, so no English library default reaches the screen.

## Redirects stay inside the app

A redirect target that comes from the request (a query parameter, a form field) goes through `safeNext` from `src/lib/safe-next.ts`. Links to the app itself, such as the ones in emails, are built with `siteUrl()`. The lint rule against reading `origin`/`host` headers is only a safety net: it misses `referer`, `request.nextUrl.origin` and `new URL(path, request.url)`, so check for those by eye.
