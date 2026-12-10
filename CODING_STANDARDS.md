# Coding standards

Judgement calls for review. Rules a linter can check live in `eslint.config.mjs` instead.

## Failures come back as results

A domain module (`src/lib/<module>/`) returns `{ ok: false, error }` for every failure a Partner can trigger, including database errors it doesn't recognise: log those and return `messages.unexpected`. Server Actions pass the result to the form. A thrown error should mean a bug in the app, not a refusal from the database.

## Everything a Partner reads is pt-BR

This covers error and validation messages too: give every zod check that can fail on user input its own message from `src/lib/messages.ts`, so no English library default reaches the screen.

## A database rule covers every write path

A rule about a parent row (a balance that never goes below zero, an archived row that stays frozen) is enforced on every table and every operation that can change it: insert, update and delete, including moving a row from one parent to another. The trigger locks the parent row (`select … for update`, in id order when there are two) before it reads anything, so two writes take turns. A trigger on the child takes the parent's lock only when the write sets or changes the link itself: foreign-key actions (`on delete set null`, `cascade`) write the child while already holding the parent's lock, so a child trigger that locks the parent on every write takes the locks in the opposite order and can deadlock with a delete. A value worked out from what the database holds right now, such as a difference from the current balance, is worked out and written in one database function, not read in one request and written in the next.

## Read back what the database decides

When a trigger or a default can set or change a value (a Transaction's Period, `created_by`, timestamps), the write returns it with `.select(...)`, and the app uses that value from then on. Echoing what was sent shows the Partner something the database didn't store.

## "Today" goes stale on the client

A date or time worked out on the server and kept in client state is wrong once the day turns, and the installed app can stay open for days. Work out `today()` on the client when it's used (a form reset, a default, a `max`), and refresh it when the page comes back into view.

## Query values are shape-checked before they reach the database

A value from the URL that is passed to a typed column (an id, a Period, a date) is checked for its shape first, and a malformed value is treated as missing. A Postgres cast error from `?plano=abc` crashes the page instead of showing it without the preset.

## Redirects stay inside the app

A redirect target that comes from the request (a query parameter, a form field) goes through `safeNext` from `src/lib/safe-next.ts`. Links to the app itself, such as the ones in emails, are built with `siteUrl()`. The lint rule against reading `origin`/`host` headers is only a safety net: it misses `referer`, `request.nextUrl.origin` and `new URL(path, request.url)`, so check for those by eye.

# Interface

How screens look and behave. Shared pieces live in `src/components/`: reuse them before building another.

## One primary action per screen

Only the action a screen exists for uses the accent (`Button`'s default variant): saving a form, "Adicionar". Everything else is `outline`, `ghost` or a link. Two accent buttons side by side mean one of them should step down.

## Use the desktop width

No narrow centred column on desktop (`max-w-md`, `max-w-3xl` on a whole page). Lay content out in columns or let lists and tables take the width. A cap is fine on a single form inside a wider layout, and on sign-in.

## Actions sit next to their item

Edit, delete and similar actions live on the row or card they act on, not in a toolbar elsewhere. On desktop they may appear on hover or focus, and must also be reachable by keyboard.

## Rarer actions go behind "⋯"

An action used now and then (archive, restore, move to another Period) goes in a `DropdownMenu` behind a "⋯" button with an accessible label, so the row shows only what is used every day.

## Explanations go behind ⓘ or in empty states

Help text doesn't take permanent space on a screen. Put it in an `InfoPopover` next to what it explains, or in the empty state shown before there is anything to list.

## Show whose Transaction it is

A listed Transaction shows the `PartnerAvatar` of its Earner or Spender (both for "Casal"). The Recorder appears only in its details, as "Lançado por …".

## Amounts are coloured by meaning

Render listed amounts with `SignedAmount`: an Income in `text-income` with "+", an Expense in the normal text colour, a refund in `text-income` with "+" and marked "Estorno". A Contribution is money moved, not spent or earned: "−" in the normal text colour. A Withdrawal is "+" in the normal text colour, never in `text-income`. In a Reserve's own history the sign follows the Reserve (`kind="reserve"`): a Contribution is "+" and a Withdrawal "−", both in the normal text colour, a yield is `text-income` with "+", and a loss is "−" in the normal text colour. `text-destructive` is only for a Shortfall or a negative Expected balance, never for an ordinary Expense.

## One accent colour

The indigo `primary` is the only accent: primary actions, the current navigation item and focus. Don't add other brand colours or tint neutral surfaces. Colour elsewhere comes only from Category colours, Partner avatars and amount colours, all from the tokens in `globals.css`, never raw Tailwind palette classes.

## Planned item states have their own colours

The one exception to "One accent colour": on the Plan, a late item ("Atrasada", "Não recebida") is `text-late` on `bg-late/15`, a pending one ("Pendente") `text-pending` on `bg-pending/15`, and a fulfilled one ("Paga", "Recebida", "Guardada") `text-done` on `bg-done/15`. Use these tokens only for those states, and badge labels in sentence case.

## A Period's own screens drop the year

Where a screen already names its Period (the Plan, its dialogs), show dates as `dd/mm` with `formatDayMonth`. Everywhere else, `formatDate`'s `dd/mm/aaaa`.

## Categories and Reserves are chips

Wherever a Category or a Reserve is shown (next to a Transaction, in a picker, in a list or a summary), render it with `CategoryChip` or `ReserveChip`, which carry its colour, icon and name. A native `<select>` used as a list filter is the one exception: it can only hold text.
