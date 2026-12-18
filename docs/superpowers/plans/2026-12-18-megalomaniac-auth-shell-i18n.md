# Auth + Shell i18n ES/EN Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Completar ES/EN en auth y shell de los 7 temas, con backend `lang/{es,en}` y switcher post-login en el user menu.

**Architecture:** Diccionarios JSON planos por dominio fusionados en `useTranslation()`; backend con archivos de traducción explícitos `lang/{es,en}` + JSON para keys inline de Fortify/emails; switcher compartido basado en query `?lang=` + sesión.

**Tech Stack:** Laravel 12, Fortify, Inertia v2, React 19, Tailwind v4, Pest 4, Wayfinder.

**Spec:** `docs/superpowers/specs/2026-12-18-megalomaniac-auth-shell-i18n-design.md`

## Global Constraints

- Sin dependencias npm/composer nuevas; sin cambios de esquema; sin rediseño visual.
- No tocar la landing (`resources/js/pages/welcome.tsx`, `landing.css`, `lang/*/landing.json`) salvo que un test lo exija.
- No correr `npm run format` ni `npm run lint` sobre todo el repo; solo archivos tocados.
- Locale por defecto `es`; EN por switcher o `?lang=en`; persiste en sesión.
- Fallback `es` solo cuando existan todos los archivos `lang/es` y `lang/es.json` y los tests de paridad pasen.

## Review Focus

- `route('login')` con sesión EN y POST inválido debe devolver error en inglés (y ES por defecto).
- Emails de reset/verificación deben salir en el locale activo sin keys crudas.
- Switcher en auth/shell debe actualizar `<html lang>` y conservar ruta/query.
- Etiquetas del shell en los 7 temas no deben mezclar idiomas (incluidas aria/hints).
- Claves faltantes o duplicadas entre diccionarios deben romper el test, no renderizar la key cruda.

---

### Task 1: Backend `lang/{es,en}` + fallback

**Files:**
- Create: `lang/es/auth.php`, `lang/es/passwords.php`, `lang/es/validation.php`, `lang/es/pagination.php`
- Create: `lang/en/auth.php`, `lang/en/passwords.php`, `lang/en/validation.php`, `lang/en/pagination.php`
- Create: `lang/es.json`, `lang/en.json`
- Modify: `config/app.php`, `.env.example`
- Test: `tests/Feature/LocaleTest.php`, `tests/Feature/TranslationKeysTest.php`

**Interfaces:**
- Produce: archivos de traducción con las mismas keys que el vendor `en`; JSON con keys exactas de Fortify y notificaciones.

- [x] Escribir tests de paridad de archivos PHP/JSON, valores no vacíos, keys de Fortify/emails y errores de login localizados ES/EN.
- [x] Crear archivos `lang/en/*` (copia del vendor) y `lang/es/*` + JSON.
- [x] Cambiar `config/app.php` y `.env.example` a fallback `es`.
- [x] Correr tests; verificar `LocaleTest`/`TranslationKeysTest` verdes.
- [x] Commit.

### Task 2: Diccionarios frontend y hook

**Files:**
- Create: `resources/js/lang/{es,en}/{auth,shell,common}.json`
- Modify: `resources/js/lib/i18n.ts`, `resources/js/components/locale-switcher.tsx` (nuevo)
- Test: `tests/Feature/TranslationKeysTest.php`

**Interfaces:**
- `useTranslation()` sigue devolviendo `{ t, locale }`; `t(key: TranslationKey, replacements?: Record<string, string|number>)`.
- `LocaleSwitcher` compartido con `className?`.

- [x] Extender `TranslationKeysTest` a todos los JSON por archivo, sin duplicados globales, no vacíos y keys requeridas.
- [x] Crear JSON ES/EN de `auth`, `shell`, `common`.
- [x] Fusionar diccionarios en `i18n.ts` + interpolación.
- [x] Crear `components/locale-switcher.tsx`.
- [x] Test + `npm run types`.
- [x] Commit.

### Task 3: Auth ES/EN + switcher

**Files:**
- Modify: `resources/js/layouts/auth-layout.tsx`, `resources/js/layouts/auth/auth-simple-layout.tsx`
- Modify: `resources/js/pages/auth/{login,register,forgot-password,reset-password,confirm-password,verify-email,two-factor-challenge}.tsx`
- Test: `tests/Feature/LocaleTest.php`, `tests/Feature/Auth/*` (si hace falta)

- [x] `AuthLayout` recibe `titleKey`/`descriptionKey` y traduce; `AuthSimpleLayout` suma `LocaleSwitcher`.
- [x] Migrar las 7 páginas a `useTranslation` y keys `auth.*` (labels, placeholders, botones, `<Head>`).
- [x] Tests de locale en auth; suite de auth verde.
- [x] Commit.

### Task 4: Shell de los 7 temas + switcher post-login

**Files:**
- Modify: `resources/js/lib/navigation-areas.ts`, `resources/js/themes/system-items.ts`
- Modify: `resources/js/components/app-sidebar.tsx`, `mobile-bottom-nav.tsx`, `user-menu-content.tsx`
- Modify: `resources/js/themes/{ember,ps3,wii,metro,editorial,w98,rack}/shell.tsx` y `menu.tsx` (los que tengan texto visible)
- Test: `tests/Feature/LocaleTest.php`

- [x] Cambiar títulos/labels de `navigation-areas.ts` y `system-items.ts` a keys; consumidores traducen con `t(...)`.
- [x] Traducir navegación, user menu, pin toggle y textos/aria/hints de shells y menús.
- [x] Agregar grupo de radio `Idioma` (`Español`/`English`) accesible en `UserMenuContent`.
- [x] Test de persistencia de locale en rutas autenticadas; `npm run types`.
- [x] Commit.

### Task 5: Verificación final + QA visual

- [x] Pint en PHP tocado; Prettier/ESLint solo en archivos tocados; `npm run types`; build de verificación.
- [x] Pest focalizado + suite completa.
- [x] QA visual auth/shell ES/EN 1440/390, Ember + un tema consola (sticky/overflow, switcher, `<html lang>`).
- [x] Review final y fix de hallazgos; commit.

## Verificación ejecutada (2026-12-18)

- Suite completa: 2540 passed (16843 assertions) en 121.40s.
- Build de verificación (Vite + PWA) en directorio temporal: OK.
- `npm run types`, Prettier y ESLint en archivos tocados, Pint en PHP: OK.
- QA visual con Chromium/Playwright CDP: auth ES/EN (1440/390), PS3 ES/EN (menú de consola, user menu, mobile) y Ember ES/EN (sidebar, user menu, bottom nav mobile), sin overflow horizontal.
- Ajuste post-QA: el selector de idioma del user menu pasó a `DropdownMenuRadioGroup`/`DropdownMenuRadioItem` para navegación por teclado accesible; verificado en PS3 ES/EN.
