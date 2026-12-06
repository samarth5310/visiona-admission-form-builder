# Visiona Botanical Academy (`DESIGN.md`)

> Cross-platform web, PWA, and Capacitor Android design system implemented across Visiona Education Academy's Admin and Student portals.

## 1. Visual Direction & Theme Modes
- **Aesthetic:** Botanical Academy — calm paper-tinted light surfaces (`#ECFDF6` / `#FFFFFF`) and deep botanical forest-slate dark surfaces (`#071612` / `#14221E`), paired with **Forest Jade** primary actions, **Terracotta** secondary highlights, **Cobalt** Admin structural accents, and **Tactile Precision** `1px` `outline-variant` borders.
- **Theme Management:** Managed globally via [ThemeContext.tsx](src/contexts/ThemeContext.tsx) (`visiona_theme` persisted in `safeStorage`; defaults to dark on Capacitor native and light on web).

## 2. Color Palette & Tokens ([src/index.css](src/index.css), [tailwind.config.ts](tailwind.config.ts))
- **Light Mode:** `background` `#ECFDF6`, `surface-container-lowest` `#FFFFFF`, `surface-container` `#E1F2EA`, `on-surface` `#101E1A`, `outline-variant` `#BDC9C6`, `primary` `#005C55`, `secondary` `#AC3400`, `tertiary` `#0142CD`, `success` `#006C4A`, `warning` `#904D00`, `error` `#BA1A1A`, `upi` `#7043C0`.
- **Dark Mode:** `background` `#071612`, `surface-container-lowest` `#03110D`, `surface-container` `#14221E`, `surface-container-high` `#1E2D28`, `on-surface` `#D5E6DF`, `outline-variant` `#3E4947`, `primary` `#80D5CB`, `secondary` `#FFB59D`, `tertiary` `#B7C4FF`, `success` `#68DBA9`, `warning` `#FFB77D`, `error` `#FFB4AB`, `upi` `#D3BBFF`.

## 3. Typography ([index.html](index.html), [src/index.css](src/index.css))
- **Display & Headlines:** `'Crimson Pro', 'Noto Sans Kannada', serif` (`.font-display-lg`, `.font-display-md`, `.font-headline`) with responsive `<= 32px` mobile scaling.
- **UI & Body:** `'PT Sans', 'Noto Sans Kannada', sans-serif`.
- **Metrics, Currency & Codes:** `'Spline Sans Mono', monospace` with `tabular-nums` (`.font-numeric`).

## 4. Cross-Platform Layout & Navigation ([PortalShell.tsx](src/components/PortalShell.tsx))
- **Desktop (`>= 1024px`):** Persistent `240px` (`w-60`) left navigation rail + sticky `64px` top utility bar + `max-w-[1280px]` content grid.
- **Tablet (`768px–1023px`):** Collapsible left drawer triggered from the sticky top utility bar.
- **Mobile & Capacitor Android (`< 768px`):** Sticky header with `env(safe-area-inset-top)` clearance + floating bottom pill navbar ([FloatingNavbar.tsx](src/components/FloatingNavbar.tsx), `h-16`, `rounded-full`, spring active indicator) + `pb-28` scroll clearance.

## 5. Shapes & Motion
- **Radii:** `8px` for inputs & buttons, `12px` for cards, `16px` for dialogs/sheets, `9999px` for badges, avatars, and floating nav pill.
- **Motion:** `100ms` state transitions, `240ms` surface enter (`cubic-bezier(0.2, 0, 0, 1)`), `280ms` spring nav pill (`cubic-bezier(0.34, 1.56, 0.64, 1)`), and global `prefers-reduced-motion` support.
