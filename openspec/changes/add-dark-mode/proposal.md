# Proposal

## Why

The app always shows light colours, even on a phone or computer set to dark mode. The app is often checked in the evening, so a bright white screen there is uncomfortable and looks out of place next to everything else on the device. The dark colours already exist in the stylesheet. The only thing missing is the wiring that turns them on.

## What Changes

- The app follows the device's light/dark setting by default, on every page, including the signed-out pages.
- A "Tema" control lets a Partner choose **Claro**, **Escuro** or **Sistema** (follow the device). The choice is saved on that device and kept between visits and sign-outs.
- The control appears next to "Sair" in the signed-in layout (sidebar on desktop, header on phones) and in the card header of the signed-out pages.
- A page loads in its final theme. It never shows the light theme for a moment before switching to dark.
- On phones, the browser's address bar takes the colour of the device's light/dark setting.
- The existing dark colours ship as they are. This change does not redesign them.

## Capabilities

### New Capabilities
- `appearance`: how the app looks on a Partner's device. It covers the light/dark theme, how a Partner picks it, and how the choice is kept.

### Modified Capabilities
None.

## Impact

- `src/app/layout.tsx`: a theme provider and a `viewport` export with `themeColor`.
- `src/app/(app)/layout.tsx` and `src/components/main-nav.tsx` footer: the theme control.
- `src/app/(auth)/layout.tsx`: the theme control in the card header.
- New theme-control component, built on the existing `dropdown-menu`.
- `next-themes` is already a dependency. It is used for the first time here.
- No database, API or Supabase changes. No conflict with ADR 0001 or ADR 0002.
- New Playwright spec under `tests/e2e/`.
