# Tasks

## 1. Theme follows the device, with no flash

- [x] 1.1 Write `tests/e2e/appearance.spec.ts` with the "device prefers dark" test (`colorScheme: "dark"`, nothing stored → `<html>` has class `dark` on `/entrar`), and watch it fail with `pnpm test:e2e appearance`
- [x] 1.2 Add the client `src/components/theme-provider.tsx` (wraps `next-themes` with `attribute="class"`, `defaultTheme="system"`, `enableSystem`, `disableTransitionOnChange`), mount it in `src/app/layout.tsx` around the children and the Toaster, and add `suppressHydrationWarning` to `<html>`. Verify that test 1.1 passes on the desktop and mobile projects and the browser console shows no hydration warning
- [x] 1.3 Add the static `viewport` export with the two `themeColor` media entries (`#ffffff` / `#0a0a0a`) to `src/app/layout.tsx`. Verify with an e2e assertion that `meta[name="theme-color"][media="(prefers-color-scheme: dark)"]` has the content `#0a0a0a`

## 2. Theme control

- [x] 2.1 Add to `appearance.spec.ts`: on `/entrar` with `colorScheme: "light"`, open "Tema", choose "Escuro" → `<html>` has `dark` and the "Escuro" `menuitemradio` is checked; reload → still dark and still checked; choose "Sistema" → `dark` is gone. Also check that "Sistema" is the checked option in the 1.1 test. Watch it fail
- [x] 2.2 Build `src/components/theme-menu.tsx`: a ghost icon-button trigger labelled "Tema" that shows both Sun and Moon with `dark:` visibility classes, plus a `DropdownMenuRadioGroup` with "Claro" / "Escuro" / "Sistema" bound to `useTheme()`. Place it in the `CardHeader` of `src/app/(auth)/layout.tsx`, right-aligned beside "Finanças". Verify that test 2.1 passes on both projects

## 3. Control in the signed-in shell

- [x] 3.1 Add to `appearance.spec.ts`: after `goToSignedIn(page, "/")`, the "Tema" button is visible on both the desktop and mobile projects, and choosing "Escuro" there applies `dark`. Also add a test that choosing "Escuro" and then signing out leaves `/entrar` dark. Watch them fail
- [x] 3.2 In `src/app/(app)/layout.tsx`, render `<ThemeMenu />` beside `<SignOutButton />` in the `MainNav` footer and in the phone header. Verify that 3.1 passes and `shell.spec.ts` still passes

## 4. Final checks

- [ ] 4.1 Run `pnpm lint`, `pnpm typecheck` and the full `pnpm test:e2e`, and verify all three pass
- [ ] 4.2 Open `/entrar`, `/` and `/categorias` in dark mode on desktop and on a phone viewport, check by eye for unreadable text or missing borders (including toasts and dropdowns), and record any colour issue as a `.scratch/` note rather than fixing it here

## Workflow follow-up

- Run `/code-review` against `add-app-foundation`'s branch point, using `proposal.md` and `specs/appearance/spec.md` as the Spec axis.
- Archive with `/openspec-archive-change`. This creates `openspec/specs/appearance/spec.md`.
