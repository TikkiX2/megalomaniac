# Auth + Shell i18n ES/EN — Fase 2

> **Fecha:** 2026-12-18 · **Estado:** aprobado en conversación · **Alcance:** auth, shell de los 7 temas y backend `lang/{es,en}`
> **Base:** Fase 1 (`docs/superpowers/specs/2026-12-08-megalomaniac-landing-containment-design.md`)

## Intención

Extender la fundación i18n de la Fase 1 a la autenticación y al shell de la app para que ES/EN sea consistente al entrar y dentro de la app, sin rediseñar auth/shell ni tocar la landing.

## Alcance

- **Auth:** las 7 páginas (`login`, `register`, `forgot-password`, `reset-password`, `confirm-password`, `verify-email`, `two-factor-challenge`), sus títulos/descripciones y el switcher ES/EN en `AuthSimpleLayout`.
- **Shell:** navegación de `navigation-areas.ts` (áreas, grupos, items), `system-items.ts`, `mobile-bottom-nav.tsx`, `app-sidebar.tsx`, `user-menu-content.tsx` y textos/aria/hints visibles de los 7 temas (`ember`, `ps3`, `wii`, `metro`, `editorial`, `w98`, `rack`).
- **Switcher post-login:** grupo de radio `Idioma` (`Español` / `English`, `role="menuitemradio"`) en `UserMenuContent`, compartido por los 7 temas; en Ember se llega vía `NavUser`. En auth se mantiene el toggle `ES / EN`. Así el control queda accesible por teclado dentro del menú.
- **Backend:** `lang/{es,en}/{auth,passwords,validation,pagination}.php` y `lang/{es,en}.json` para las keys inline de Fortify y los textos de notificaciones por email (reset y verificación). Al probar paridad, `fallback_locale` vuelve a `es`.
- **Landing:** sin cambios funcionales ni visuales.

## Fuera de alcance

- Contenido de páginas de Settings (perfil, apariencia, 2FA, conexiones, API keys, AI, skills) y widgets compartidos (`ThemePicker`, `DeleteUser`, modales 2FA).
- Módulos de las 11 áreas.
- `ChooseTomorrowNotification` (copy en base de datos).
- Rediseño visual, nuevas dependencias, cambios de esquema.

## Decisiones

1. **Diccionarios:** archivos planos por dominio `resources/js/lang/{es,en}/{auth,shell,common}.json`, fusionados en el `useTranslation()` existente. Keys prefijadas por dominio (`auth.*`, `shell.*`, `common.*`); `landing.json` queda intacto. `t(key, replacements?)` admite interpolación `:name`.
2. **Switcher:** componente compartido `resources/js/components/locale-switcher.tsx` que conserva ruta/query, usa `router.get(..., { lang })`, actualiza `<html lang>` en `onSuccess`. Se muestra en auth (arriba a la derecha) y en `UserMenuContent`.
3. **Backend:** copia explícita de `en` + traducción `es` de los 4 grupos del framework y de las keys JSON de Fortify/notificaciones. Tests de paridad, valores no vacíos, “sin keys crudas” y errores/emails localizados.
4. **Tests frontend/datos:** paridad ES/EN por archivo, sin keys duplicadas al fusionar, valores no vacíos y keys requeridas de auth/shell/common.

## Verificación

- Pest focalizado + suite completa.
- Pint en PHP tocado; Prettier/ESLint solo en archivos tocados; `npm run types`; build de verificación.
- QA visual ES/EN en auth y shell (1440/390, Ember + un tema consola), verificando que el locale persiste al navegar y recargar.
