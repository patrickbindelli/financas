# Design

## Context

The groundwork for a theme switch already exists, but none of it is connected:

- `src/app/globals.css` defines the full shadcn token set for `:root` and for `.dark`. It also defines `@custom-variant dark (&:is(.dark *))`, so dark mode is driven by a `dark` class on an ancestor, not by a media query.
- `next-themes` is a dependency, but no provider is mounted. `src/components/ui/sonner.tsx` already calls `useTheme()` and falls back to `"system"`.
- No page or app component hard-codes colours outside `components/ui`. The `bg-*`/`text-*` classes all go through tokens, so turning on `.dark` restyles everything.
- `MainNav` shows its `footer` (currently `<SignOutButton />`) only in the desktop sidebar. On phones, `(app)/layout.tsx` renders a separate header holding "Finanças" and `<SignOutButton />`.
- `(auth)/layout.tsx` is a centred `Card` whose `CardHeader` contains only the `CardTitle` "Finanças".

## Goals / Non-Goals

**Goals:**
- One theme control component, used in all three places.
- No flash of the wrong theme on load, including on the first visit and with a forced theme.

**Non-Goals:**
- Changing the dark colours. The shadcn neutral palette ships unchanged.
- Saving the choice to the Partner's profile or syncing it between devices.
- Making `theme-color` follow a forced theme. It follows the device's setting only.
- A settings page.

## Decisions

### `next-themes` with `attribute="class"`, mounted in the root layout
Wrap `{children}` and `<Toaster />` in `src/app/layout.tsx` with a small client `ThemeProvider` (`src/components/theme-provider.tsx`) that re-exports `next-themes`' provider with `attribute="class"`, `defaultTheme="system"`, `enableSystem` and `disableTransitionOnChange`. Add `suppressHydrationWarning` to `<html>`, because the provider's inline script sets the class before React hydrates.

- *Why:* it matches the `.dark` class variant that already exists, and the library already handles the blocking script that prevents a flash, the storage, sync between tabs and the system media query. Sonner already reads from it.
- *Alternative:* a cookie read on the server that renders `class="dark"`. That removes the inline script, but it makes the root layout dynamic and still can't know the device setting when the choice is "Sistema". Rejected.

### Storage: `localStorage` (the `next-themes` default)
The choice is saved per device under the library's default key. It still works on signed-out pages and adds no database round trip. This satisfies the "kept per device" requirement in the spec.

### One `ThemeMenu` component built on `DropdownMenu` + `DropdownMenuRadioGroup`
`src/components/theme-menu.tsx` (client) renders a ghost icon `Button` as the `DropdownMenuTrigger`, with `aria-label="Tema"`. The menu holds a `DropdownMenuRadioGroup` bound to `theme` / `setTheme`, with the items "Claro" (`light`), "Escuro" (`dark`) and "Sistema" (`system`). The radio items provide the "marked as current" state and the right ARIA roles (`menuitemradio` + `aria-checked`), which also gives the tests clean locators.

- The trigger icon shows `resolvedTheme`: `Sun` for light, `Moon` for dark. It is the visible theme, not the stored choice, so "Sistema" on a dark device shows a moon.
- Hydration: `theme`/`resolvedTheme` are `undefined` on the server. Rendering both icons and hiding one with CSS (`dark:hidden` / `hidden dark:block`) keeps the server and client markup identical, with no mounted-state effect.
- *Alternative:* a button that cycles through the three themes. Rejected during the design session: a Partner can't tell what "Sistema" will resolve to.

### Placement
- Desktop sidebar: the `MainNav` `footer` becomes a row holding `<ThemeMenu />` and `<SignOutButton />`.
- Phone header in `(app)/layout.tsx`: the same pair on the right of "Finanças".
- `(auth)/layout.tsx`: `CardHeader` lays out the title and `<ThemeMenu />` on one row, with the control on the right.

`MainNav` keeps its `footer` prop. Only what the layout passes in changes.

### `theme-color` from a static `viewport` export
In `src/app/layout.tsx`:
```ts
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
};
```
The hex values are the sRGB equivalents of `--background` in `:root` (`oklch(1 0 0)`) and `.dark` (`oklch(0.145 0 0)`). Hex is used because some browsers ignore `oklch` in `theme-color`. A static object keeps the layout static.

### Tests: Playwright only
`tests/e2e/appearance.spec.ts` runs on both the desktop and mobile projects:
1. Open `/entrar` with `colorScheme: "light"`, choose "Tema" → "Escuro", check that `<html>` has the class `dark` and "Escuro" is checked, reload, and check it again.
2. Use `colorScheme: "dark"` with nothing stored, check that `<html>` has `dark` and "Sistema" is checked.
3. Signed in: the "Tema" control is visible on `/` (this covers the phone header vs desktop sidebar split).

Assert on the `dark` class, not on computed colours. The class is the contract between `next-themes` and the tokens, and checking pixels would be brittle. Running test 1 on `/entrar` also covers the signed-out control without a sign-in. No unit tests: `ThemeMenu` is a thin binding over a library.

## Risks / Trade-offs

- [The inline script from `next-themes` conflicts with a future strict CSP] → There is no CSP today. If one is added, it has to allow this script (nonce or hash).
- [A forced theme leaves the browser bar showing the device's colour] → Accepted, and allowed by the spec. A fix would need a client effect that rewrites the meta tag.
- [Toaster passes `theme` ("system") rather than `resolvedTheme`] → Sonner resolves "system" through the media query itself. With "Claro" or "Escuro" forced, it receives `light` or `dark` directly. No change needed.
- [An e2e test leaks the stored choice into other tests] → Each Playwright test gets a fresh browser context, so `localStorage` doesn't carry over.
