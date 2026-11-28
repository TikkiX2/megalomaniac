# Sistema de temas de UI — Diseño

> Fecha: 2026-11-27 · Estado: aprobado · Alcance: shell global de la app autenticada

## Intención

La app tiene una sola piel (Ember) y una sola navegación (sidebar de áreas + bottom nav móvil). Queremos **varias pieles completas** sobre las mismas rutas, datos y permisos: Ember se queda como default y se suman **PS3/XMB**, **Wii Menu** y **Metro/Windows Phone 8**.

Un tema no es un cambio de colores: cambia **navegación, tokens, tipografía, radios, modales, foco y movimiento**. No rediseña las 108 páginas una por una.

## Objetivos

- Registro de 4 temas seleccionables y persistidos por usuario.
- Cada tema cambia el shell de navegación y la capa visual compartida.
- Las 108 páginas existentes siguen funcionando y se ven coherentes en cada tema.
- PS3/XMB primero; después Wii y Metro.
- Ember queda visualmente igual que hoy.
- Sin dependencias nuevas.

## No objetivos

- No se reescriben páginas ni se duplican rutas/controladores.
- No se cambian modelos, datos ni permisos, salvo `users.ui_theme`.
- No hay temas por página ni branding multi-tenant.
- No se copian assets, logos, iconos ni sonidos de Sony, Nintendo o Microsoft.
- No se agregan sonidos ni cursores personalizados.
- Login/registro quedan en Ember.

## Anti-objetivos

- Que el tema sea solo un cambio de paleta con la misma sidebar.
- Que una piel clara deje texto blanco sobre blanco o tarjetas ilegibles.
- Que la navegación de consola rompa teclado, foco o el scroll del contenido.
- Que sumar un tema obligue a tocar las 108 páginas.

## Hallazgos que condicionan el diseño

- `MainLayout` es el único shell real. `gym-layout`, `health-layout`, `people-layout`, `nutrition-layout`, `grocery-layout`, `supplement-layout` y `chat-layout` son pass-through; `settings/layout` solo agrega la navegación de ajustes.
- `resources/js/lib/navigation-areas.ts` ya define **11 áreas** (Hoy, Gym, Proyectos, Diario, Multimedia, IA, Finanzas, Freelance, Salud, Personas, Más) con grupos, páginas, badges y `findActiveArea/findActiveItem`. Es la fuente única para los cuatro shells.
- Los primitivos shadcn (`Dialog`, `Button`, `Select`, etc.) ya usan tokens (`bg-background`, `border`, `rounded-lg`, `--radius`). Los modales y radios se adaptan solos si los tokens cambian.
- Hay **1.573 utilidades de color hardcodeadas** en 53 archivos: `#3e2121` (574), `#e8b4b4` (525), `#1c0f0f` (273), `#2b1a1a` (204), `#ef4444` (43). Además **868 `text-white`**, **124 `bg-white/*`** y **63 sombras rojas**.
- Sin una pasada de tokenización, el tema Wii claro se rompe. La pasada es mecánica y en Ember debe quedar pixel-equivalente.
- `resources/views/app.blade.php` fija `class="dark"`; no hay `data-theme`. El tema debe pintarse antes del primer render para evitar flash.
- El usuario autenticado se comparte completo por Inertia (`auth.user`), así que `ui_theme` viaja sin middleware nuevo.

## Enfoques considerados

**A. Un árbol de rutas + registro de shells (elegido).** El layout raíz resuelve el shell según el tema. Todos consumen `navAreas` y la URL. Tokens por `data-theme`. Shells no-Ember en chunks lazy. No duplica rutas, auth, prefetch ni QA.

**B. Rutas/layouts paralelos por tema.** Máxima libertad, pero triplica rutas, sesión y QA; cada página tendría que existir por tema. Descartado.

**C. Mini-apps o iframes por tema.** Aislamiento total, pero duplica sesión, datos y despliegue. Descartado.

## Decisiones

- **Navegación persistente y compacta**, no una pantalla de menú que tapa el contenido. El shell ocupa chrome (rail/paneles/strip) y el contenido sigue visible y scrolleable. Es la única forma de que las 108 páginas sigan siendo usables a diario.
- **PS3 oscuro**, **Wii claro**, **Metro oscuro**. Ember default.
- **Wii claro** exige la tokenización; se acepta ese costo porque es la identidad del menú original.
- **Sin assets de consola**: oleada, canales y tiles son CSS + Lucide.
- **Selector en Ajustes → Apariencia**, con 4 tarjetas de preview. Sin switcher global.
- **Persistencia**: `users.ui_theme` es la fuente de verdad. La DB pre-pinta a usuarios autenticados; los invitados siempre pintan Ember. Cookie y localStorage quedan como espejo cliente.
- **Fallback**: DB inválida → `ember`; cookie inválida o ausente se ignora en el pre-paint; nunca una pantalla rota.
- **Ajustes (`/settings/*`) no pertenece a ninguna área**: el shell se muestra sin ítem activo y con el acceso a Ajustes visible.
- **Auth queda fuera del sistema de temas** (Ember).

## Arquitectura

### Backend

- `App\Settings\Enums\UiTheme` (backed string): `ember`, `ps3`, `wii`, `metro`.
- Migración: `users.ui_theme` string, default `ember`.
- `AppearanceController@edit` renderiza `settings/appearance`; `@update` valida `theme` con `Rule::in(UiTheme::values())`, guarda y encola la cookie espejo `ui_theme` (1 año, `SameSite=Lax`, fuera de `EncryptCookies`).
- Rutas `GET/PUT settings/appearance` (`appearance.edit`, `appearance.update`) dentro de `auth,verified`.
- `auth.user.ui_theme` se comparte automáticamente.
- Blade: autenticados → `UiTheme::tryFrom(user->ui_theme)`; invitados → `ember`. Pinta `data-theme` en `<html>` antes de hidratar.

### Frontend

- `resources/js/themes/types.ts`: `ThemeId`, `ThemeDefinition`, `ShellProps`.
- `resources/js/themes/registry.ts`: metadata de los 4 temas (label, descripción, acento).
- `resources/js/themes/theme-provider.tsx`: contexto `useTheme()`; aplica `data-theme`, cookie y localStorage; sincroniza con `router.on('navigate')` para login/logout; persiste con `router.put('/settings/appearance', ..., { preserveScroll, preserveState })`.
- `resources/js/themes/shells.ts`: mapa `ThemeId → ComponentType<ShellProps>`; Ember estático, el resto `lazy()` + `Suspense`.
- `resources/js/layouts/main-layout.tsx` queda como cáscara fina que renderiza el shell del tema.
- `resources/js/themes/ember/shell.tsx`: extracción exacta del `MainLayout` actual (sidebar, header, bottom nav, FAB IA).
- `resources/js/themes/item-icons.ts`: icono Lucide por href/página, con fallback.

### Tokens

`resources/css/app.css` conserva `:root` (Ember) y suma bloques `[data-theme='ps3'|'wii'|'metro']` en `resources/css/themes/*.css`, importados desde `app.css`.

| Token | Ember | PS3 | Wii | Metro |
|---|---|---|---|---|
| `--background` | `#1c0f0f` | `#05070a` | `#eaf4fa` | `#0b0b0b` |
| `--foreground` | `#ffffff` | `#f4f7fb` | `#12313f` | `#ffffff` |
| `--card` | `#2b1a1a` | `#0e141c` | `#ffffff` | `#1f1f1f` |
| `--card-foreground` | `#ffffff` | `#f4f7fb` | `#12313f` | `#ffffff` |
| `--primary` | `#ef4444` | `#7cc8ff` | `#0b6f9e` | `#00b7c3` |
| `--primary-foreground` | `#ffffff` | `#04121f` | `#ffffff` | `#001417` |
| `--secondary` | `#3e1e1e` | `#16202c` | `#dcecf5` | `#262626` |
| `--muted` | `#3a2020` | `#16202c` | `#dcecf5` | `#262626` |
| `--muted-foreground` | `#e8b4b4` | `#9fb2c6` | `#4d6b7a` | `#a6a6a6` |
| `--border` / `--input` | `#3e2121` | `#26394d` | `#bcd8e6` | `#333333` |
| `--ring` | `#ef4444` | `#dff3ff` | `#0b6f9e` | `#00b7c3` |
| `--radius` | `0.75rem` | `0.375rem` | `0.75rem` | `0.125rem` |

- PS3: `--font-sans` con pesos livianos; foco blanco/cian.
- Wii: tipografía redondeada del sistema (`ui-rounded` como fallback), sombras azuladas suaves.
- Metro: `--font-sans` con `'Segoe UI', system-ui`; radios casi rectos y overrides acotados para `rounded-xl/2xl/3xl`.

### Adaptación del contenido

- Sin cambios estructurales ni wrappers que alteren el layout de las páginas.
- El shell define fondo, chrome y foco; las páginas heredan tokens (`bg-card`, `text-foreground`, `border-border`).
- Radios: `--radius` + overrides de tema para clases fijas (`rounded-xl`, `rounded-2xl`, `rounded-3xl`).
- Modales/diálogos/menús: ya tokenizados; se agregan overrides de radio/sombra por tema.
- Sombras rojas: se reemplazan por utilidades `glow-primary*` que usan `color-mix` con `--primary`.
- Charts/colores de datos: se mueven a `var(--chart-N)` donde el SVG lo permita; los colores de proyecto del usuario se respetan.

### Shells

**PS3/XMB**
- Fondo: oleada CSS (3 capas borrosas animadas, 18–26 s, `pointer-events-none`; estática con `prefers-reduced-motion`).
- Desktop ≥1024 px: rail horizontal superior con las 11 áreas (icono + label), columna izquierda de 240 px con las páginas del área enfocada, contenido a la derecha sobre panel de vidrio oscuro.
- Foco de área = preview de sus páginas (hover o teclado). El ítem activo se marca con glow; la URL manda.
- Teclado: ←→ cambia de área, ↓ entra a la lista, ↑↓ recorre, Enter abre, Esc vuelve al rail.
- Móvil: rail horizontal scrolleable + fila de ítems scrolleable; contenido debajo.
- Reloj arriba a la derecha + acceso a Ajustes/perfil. Sin FAB de IA (IA es un área).

**Wii Menu**
- Fondo claro con franjas diagonales suaves; barra superior con nombre, reloj, usuario y Ajustes.
- Desktop: panel izquierdo tipo canal con grilla 2×N de áreas (tiles blancos redondeados, icono grande) y, debajo del área activa, sus páginas como canales pequeños. Contenido a la derecha.
- Móvil: botón “Canales” abre un `Sheet` con la grilla 2 columnas; al elegir un área se ven sus páginas; al elegir una página navega y cierra.
- Teclado: flechas recorren la grilla, Enter abre, Esc vuelve.

**Metro/WP8**
- Fondo casi negro; barra superior con usuario, reloj y Ajustes.
- Strip horizontal de 180 px con columnas por área: cabecera tipográfica grande + tiles de páginas (small/wide/tall/large, mapa curado). Contenido debajo.
- Pan horizontal con wheel/trackpad/drag y flechas; Esc vuelve al inicio del strip. Tiles con press/tilt sutil.
- Móvil: el strip sigue siendo horizontal; el contenido va debajo en scroll vertical.
- Radios 0–2 px, bordes finos, sin sombras difusas, acento cian.

## Accesibilidad

- Todos los shells operables por teclado; foco visible por tema; `aria-current` en el ítem/área activa.
- Targets ≥44 px en móvil.
- Contraste AA en texto y controles; Wii se audita explícitamente.
- `prefers-reduced-motion`: sin oleada animada, sin tilt, sin transiciones largas.
- Modales conservan focus trap de Radix.

## Rendimiento

- Shells no-Ember en chunks separados (`React.lazy`), sin librerías nuevas.
- Animaciones solo `transform`/`opacity`; oleada CSS, no canvas.
- Sin imágenes nuevas; iconos Lucide existentes.
- El cambio de tema no recarga la página ni pierde scroll.

## Fases

0. Infra: enum, migración, endpoint, provider, pre-paint, selector, tests.
1. Tokenización mecánica y utilidades de glow.
2. Extracción del shell Ember + contrato de shells.
3. PS3/XMB.
4. Wii Menu (incluye auditoría del tema claro).
5. Metro/WP8.
6. Accesibilidad, motion, performance y QA final.

## Criterios de aceptación

- Cambiar de tema persiste tras recargar y en otro dispositivo; sin flash.
- Un valor inválido cae en Ember.
- Los 4 shells llegan a las 11 áreas y a las 108 páginas; marcan bien área e ítem en rutas profundas.
- `/settings/*` funciona en los 4 temas sin ítem activo falso.
- Ember queda visualmente igual.
- Modales, radios, bordes y sombras siguen al tema.
- Teclado completo en PS3/Wii/Metro; Esc y focus trap funcionan.
- Móvil 390 px sin overflow horizontal y con navegación alcanzable.
- `npm run types`, `npm run build`, eslint y Pint pasan; Pest de apariencia pasa.

## Riesgos

- **Tokenización**: 1.573 reemplazos pueden introducir regresiones. Mitigación: mapeo exacto, grep de verificación, build y QA visual de las vistas top.
- **Wii claro**: superficies hardcodeadas que no se detecten. Mitigación: auditoría por página + `text-white` y `bg-white` migrados.
- **Scroll anidado**: el shell fija altura y el contenido scrollea dentro. Mitigación: probar páginas con `sticky` (tareas, rutinas, diario) y tablas anchas.
- **Foco de consola**: teclado puede competir con modales. Mitigación: handlers solo en el nav, no en el documento.
- **Flash de tema**: mitigado con el pre-paint desde la DB en Blade y la sincronización del provider en navegaciones Inertia.
