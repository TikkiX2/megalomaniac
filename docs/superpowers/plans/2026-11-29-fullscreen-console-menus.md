# Full-Screen Console Menus Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans.
> Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Turn the PS3/XMB, Wii and Metro shells into full-screen console menus
that open a page and return via a Home button, keeping all routes and Ember
untouched.

**Architecture:** Each console shell renders a slim content bar plus a Radix
full-screen dialog. A shared hook owns the per-theme `sessionStorage` flag and
the Home button ref; a shared dialog owns focus trap and focus restore; each
theme supplies its own menu layout and CSS animation.

**Tech Stack:** React 19, Inertia v2, TypeScript, Tailwind v4, Radix Dialog,
Lucide. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-11-29-fullscreen-console-menus-design.md`

## Global Constraints

- Do not add npm or Composer dependencies.
- Do not add, rename or remove routes. No backend changes.
- Keep the 11 areas and every existing page reachable, including deep routes.
- Keep `aria-current`, keyboard access, 44 px targets and reduced motion.
- Ember must remain visually and behaviourally unchanged.
- All UI copy stays in Spanish.
- No Sony/Nintendo/Microsoft assets, logos or sounds.
- Build/test commands run in Docker (no host Node): `docker run --rm -v
/opt/megalomaniac/app:/app -w /app node:22 sh -lc "npm ci && npm run types"`.

## Tasks

### Task 1: Shared menu infrastructure

**Files:**

- Create: `resources/js/themes/use-console-menu.ts`
- Create: `resources/js/themes/console-menu.tsx`
- Create: `resources/js/themes/system-items.ts`
- Modify: `resources/js/components/ui/dialog.tsx`
- Modify: `resources/js/themes/theme-provider.tsx`

- [x] `useConsoleMenu(theme)` returns `{ menuOpen, setMenuOpen, homeRef }`.
      Initial `menuOpen` is `sessionStorage['console-menu-seen:<theme>'] !== '1'`;
      a mount effect writes the flag. Export
      `clearConsoleMenuSeen(theme)`.
- [x] `DialogFullscreenContent` renders a portal + `DialogPrimitive.Content`
      fixed to `inset-0`, `h-dvh`, `w-full`, `overflow-hidden`, no default close
      button.
- [x] `ConsoleMenu` wraps `Dialog` with `DialogFullscreenContent`, hidden
      `DialogTitle`/`DialogDescription`, `aria-describedby={undefined}`,
      `onOpenAutoFocus` using `initialFocusRef`, `onCloseAutoFocus` restoring
      `homeRef`, and optional `onEscapeKeyDown`.
- [x] `systemItems` exports Apariencia, Perfil and Cerrar sesión (logout route).
- [x] `ThemeProvider.setTheme` calls `clearConsoleMenuSeen(next)` before
      `setThemeState(next)`.

### Task 2: PS3 / XMB

**Files:**

- Create: `resources/js/themes/ps3/menu.tsx`
- Delete: `resources/js/themes/ps3/nav.tsx`
- Modify: `resources/js/themes/ps3/shell.tsx`
- Modify: `resources/css/themes/ps3.css`

- [x] Menu: full-screen wave, 12 horizontal categories (11 + Sistema), vertical
      page list under the focused icon, Sistema items, active area/item marks.
- [x] Keyboard: ←→ categories, ↓ first item, ↑↓ items, ↑ at first returns to
      categories, Enter follows, Esc closes.
- [x] Shell: slim translucent bar with Home ("XMB"), clock, user menu, Settings;
      full-width content; skip link; menu mounted once.
- [x] CSS: menu background/transparent chrome, open/close zoom-fade, items
      entrance, reduced motion.

### Task 3: Wii Menu

**Files:**

- Create: `resources/js/themes/wii/menu.tsx`
- Delete: `resources/js/themes/wii/channels.tsx`
- Modify: `resources/js/themes/wii/shell.tsx`
- Modify: `resources/css/themes/wii.css`

- [x] Menu home: 4×3 grid (2 cols mobile) with 11 areas + Ajustes; active area
      ring; view state `home | area`.
- [x] Area view: back button, area title, page channels grid, page navigation
      closes the menu; Esc returns to home from area, closes from home.
- [x] Keyboard grid navigation by visible columns; focus moves to back button
      when entering an area and to the area channel when returning.
- [x] Shell: white sticky bar with Home ("Wii Menu"), clock, user, Settings;
      remove Sheet and side panel; content full width.
- [x] CSS: zoom open/close, view transition, reduced motion.

### Task 4: Metro

**Files:**

- Create: `resources/js/themes/metro/menu.tsx`
- Delete: `resources/js/themes/metro/panorama.tsx`
- Modify: `resources/js/themes/metro/shell.tsx`
- Modify: `resources/css/themes/metro.css`

- [x] Start screen: brand header, clock, horizontal groups (11 + Sistema), tiles
      with `tileSize`, wheel/drag pan, focus active tile.
- [x] Mobile: vertical groups with 2-column tiles, no horizontal pan.
- [x] Keyboard: arrows across tiles, Home/End, Esc closes.
- [x] Shell: flat black bar with Home ("Start"), clock, user, Settings; remove
      panorama strip; content full width.
- [x] CSS: slide open/close, tile stagger, press/tilt, reduced motion.

### Task 5: Verification and QA

- [x] `npm run types`, `npm run build`, `npx eslint resources/js/themes
  resources/js/components/ui/dialog.tsx`.
- [x] Browser QA (desktop 1440 and mobile 390) for ps3, wii and metro: menu
      opens on first entry, Home reopens, area/page navigation works, Escape
      closes and restores focus, no horizontal overflow, `/settings` reachable.
- [x] Confirm Ember unchanged and existing tests still pass.
