# Temas Revista, Escritorio 98 y Rack — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Agregar tres themes completos (shell + menú + tokens) sin tocar los cuatro existentes.

**Architecture:** Cada tema es un shell lazy + menú + CSS con scope `html[data-theme='…']`, registrado en `ThemeId`, `THEMES` y `UiTheme`. Todo se alimenta de `navAreas`, `systemItems` y los primitives existentes (`ConsoleMenu`, Radix Dropdown, `useConsoleMenu`, `useClock`).

**Tech Stack:** React 19, Inertia v2, Tailwind v4, Radix UI, Laravel 12, Pest 4.

**Spec:** Disejo aprobado en conversación (2026-12-02). Sin archivo de spec.

## Global Constraints

- Sin dependencias nuevas de npm ni Composer.
- No refactorizar `ember`, `ps3`, `wii` ni `metro`.
- Labels y descripciones en español.
- `editorial` y `w98` son light; `rack` es dark. `registry.scheme` y `UiTheme::isDark()` deben coincidir.
- Reusar `ConsoleMenu`, `navAreas`, `systemItems`, `useConsoleMenu`, `useClock`, `findActiveArea`.
- Todo shell incluye skip link a `#theme-content`, foco restaurado y `prefers-reduced-motion`.
- Controles decorativos van con `aria-hidden`; nada de botones falsos.
- No editar páginas para arreglar contraste: preferir overrides con scope de tema.
- Fuentes: Instrument Serif vía Bunny; Tahoma/Verdana y stacks del sistema para 98/rack.
- Tests PHP corren dentro del contenedor dev con opcache CLI desactivado; `npm run types/build` corren en el contenedor node.

## Review Focus

1. Texto `text-white` sobre cards claras en `fitness/grocery`, `fitness/supplement`, `fitness/routines`, `inspiration/moodboard` → contraste ilegible.
2. Auto-apertura y foco del menú Inicio 98 → el foco debe volver a Inicio y Escape debe cerrar.
3. Navegación de 9 áreas en 390px → sin scroll horizontal del body en editorial/rack.
4. Movimiento del VU y animaciones de menú → deben detenerse con reduced motion.
5. Cambiar de tema con un menú abierto → sin overlays huérfanos ni foco perdido.
6. `scheme` del registry vs `UiTheme::isDark()` → `.dark`, `color-scheme` y `theme-color` correctos.
7. Si Bunny no carga → los fallbacks serif/sans/mono mantienen la jerarquía.
8. Preview del picker → debe distinguir los tres temas, no solo el color.

## File Structure

**Crear**
- `resources/js/themes/editorial/{shell,menu}.tsx`
- `resources/js/themes/w98/{shell,menu}.tsx`
- `resources/js/themes/rack/{shell,menu}.tsx`
- `resources/css/themes/{editorial,w98,rack}.css`

**Modificar**
- `resources/js/themes/types.ts` — `ThemeId` + `previewStyle`
- `resources/js/themes/registry.ts` — 3 entradas
- `resources/js/themes/shells.ts` — 3 lazy imports + `Record<ThemeId, …>`
- `resources/css/app.css` — imports + `--font-serif`
- `resources/views/app.blade.php` — themeColor + Instrument Serif
- `resources/js/components/theme-picker.tsx` — previews por estilo
- `app/Settings/Enums/UiTheme.php` — 3 cases + `isDark`
- `tests/Feature/Settings/AppearanceTest.php` — cobertura

---

## Task 1: Editorial

**Files:**
- Create: `resources/js/themes/editorial/shell.tsx`, `menu.tsx`, `resources/css/themes/editorial.css`
- Modify: `types.ts`, `registry.ts`, `shells.ts`, `app.css`, `app.blade.php`, `UiTheme.php`, `AppearanceTest.php`

**Interfaces:**
- Consumes: `ShellProps`, `navAreas`, `systemItems`, `ConsoleMenu`, `useConsoleMenu`.
- Produces: `ThemeId` incluye `'editorial'`; `shellComponents.editorial`; `UiTheme::Editorial`; clases `.editorial-shell`, `.editorial-menu`.

- [ ] **Step 1: Test que falla**

```php
test('editorial theme can be selected and prepaints', function () {
    $user = User::factory()->create(['ui_theme' => UiTheme::Ember->value]);

    $this->actingAs($user)
        ->put(route('appearance.update'), ['theme' => 'editorial'])
        ->assertSessionHasNoErrors();

    expect($user->refresh()->ui_theme)->toBe('editorial');
    expect(UiTheme::tryFrom('editorial')?->isDark())->toBeFalse();

    $this->get(route('dashboard'))
        ->assertOk()
        ->assertSee('data-theme="editorial"', false);
});
```

- [ ] **Step 2: Verificar que falla**

`php artisan test --compact --filter=editorial` → falla en validación.

- [ ] **Step 3: Enum y prepaint**

En `UiTheme.php`: `case Editorial = 'editorial';` y `isDark()` con `match` (Wii, Editorial, W98 → false). En `app.blade.php`: `'editorial' => '#f4f0e6'`. Agregar `instrument-serif:400,400italic` a la URL de Bunny.

- [ ] **Step 4: Verificar que pasa**

`php artisan test --compact --filter=editorial` → PASS.

- [ ] **Step 5: Shell**

`EditorialShell`:
- Barra superior sticky con fecha (`Intl.DateTimeFormat('es-AR', …)`), "N.º 12", usuario (DropdownMenu reusado) y ajustes.
- Masthead `font-serif` gigante "Megalomaniac" + sumario; botón "Índice" con `homeRef`.
- Nav de secciones desde `navAreas`, activa con `findActiveArea`, scroll horizontal en móvil.
- `<main id="theme-content">` con `max-width: 1280px`.
- Footer colofón. `useConsoleMenu('editorial')`.

`EditorialMenu`: `ConsoleMenu theme="editorial"`, grilla de 3 columnas con secciones, folios y una portada destacada; sistema al final; `initialFocusRef` al primer link y `restoreFocusRef`.

- [ ] **Step 6: Tokens**

`html[data-theme='editorial']` con papel/tinta/rojo, `--radius: 0`, `--font-serif`, sidebar; overrides de `.rounded-*` a 0 y `.shadow-*` a none; cards con borde hairline; foco visible rojo.

- [ ] **Step 7: Tipos, registro y shell map**

`ThemeId`, entrada en `THEMES` (`label: 'Revista'`), `shellComponents` tipado como `Record<ThemeId, ComponentType<ShellProps> | LazyExoticComponent<ComponentType<ShellProps>>>`.

- [ ] **Step 8: Verificar build**

`npm run types` y `npm run build` → sin errores.

- [ ] **Step 9: Render check**

390/768/1440 en `/dashboard`, `/settings/appearance`, `/today/week`: sin overflow, Índice abre/cierra con Escape, foco vuelve a "Índice", skip link funciona.

- [ ] **Step 10: Commit**

`git add … && git commit -m "feat(themes): add editorial shell"`

---

## Task 2: Escritorio 98

**Files:** equivalentes a Task 1 en `themes/w98/` y `themes/w98.css`.

**Interfaces:**
- Consumes: patrón de Task 1; `DropdownMenu`, `DropdownMenuSub`.
- Produces: `'w98'`, `UiTheme::W98`, `.w98-shell`, `.w98-taskbar`, `.w98-start`.

- [ ] **Step 1: Test que falla**

```php
test('w98 theme can be selected and is light', function () {
    $user = User::factory()->create(['ui_theme' => UiTheme::Ember->value]);

    $this->actingAs($user)
        ->put(route('appearance.update'), ['theme' => 'w98'])
        ->assertSessionHasNoErrors();

    expect($user->refresh()->ui_theme)->toBe('w98');
    expect(UiTheme::tryFrom('w98')?->isDark())->toBeFalse();
});
```

- [ ] **Step 2:** `php artisan test --compact --filter=w98` → FAIL.
- [ ] **Step 3:** Enum `W98`, `isDark` false, themeColor `#008080`.
- [ ] **Step 4:** test → PASS.
- [ ] **Step 5: Shell**

Fondo teal con textura; ventana maximizada con titlebar decorativa (icono + nombre de página); taskbar fija con Inicio, área activa, ajustes, reloj y usuario. `useConsoleMenu('w98')` controla el `DropdownMenu` de Inicio. Sin glifos `_ □ ×`.

- [ ] **Step 6: Menú Inicio**

`DropdownMenu` con sidebar azul "Megalomaniac 98", items por área y submenús (`DropdownMenuSub`) con subitems; foco punteado; ancho 320px en desktop, casi full-width en móvil.

- [ ] **Step 7: Tokens y biseles**

`#c0c0c0/#000080/#008080`, Tahoma, radios 0. Overrides:
- `.shadow-*` → none.
- `[data-slot='card']`, `[data-slot='button']`, `input`, `select`, `textarea` → bisel raised.
- `:active` y inputs → bisel sunken.
- Scrollbars webkit cuadradas.

- [ ] **Step 8:** tipos/registro/shell map; `npm run types && npm run build`.
- [ ] **Step 9:** render check 390/1440; Inicio auto-abre una vez, Escape cierra, foco vuelve; sin overflow.
- [ ] **Step 10:** commit `feat(themes): add windows 98 shell`.

---

## Task 3: Rack

**Files:** equivalentes en `themes/rack/` y `themes/rack.css`.

**Interfaces:**
- Consumes: patrón de Task 1; `ConsoleMenu`.
- Produces: `'rack'`, `UiTheme::Rack`, `.rack-shell`, `.rack-menu`.

- [ ] **Step 1: Test que falla**

```php
test('rack theme can be selected and is dark', function () {
    $user = User::factory()->create(['ui_theme' => UiTheme::Ember->value]);

    $this->actingAs($user)
        ->put(route('appearance.update'), ['theme' => 'rack'])
        ->assertSessionHasNoErrors();

    expect($user->refresh()->ui_theme)->toBe('rack');
    expect(UiTheme::tryFrom('rack')?->isDark())->toBeTrue();
});
```

- [ ] **Step 2:** `php artisan test --compact --filter=rack` → FAIL.
- [ ] **Step 3:** Enum `Rack` (dark), themeColor `#1a1a1c`.
- [ ] **Step 4:** test → PASS.
- [ ] **Step 5: Shell**

Rieles con tornillos (solo desktop), placa master con marca grabada, LED, reloj display y botones reales (usuario/ajustes); nav de módulos con LED y activo ámbar; `<main>` en bay con cabecera "CH 0N — Área". VU y knobs decorativos con `aria-hidden`.

- [ ] **Step 6: Patchbay**

`ConsoleMenu theme="rack"` con canales por área (LED + label + subitems), master a la derecha (sistema, ajustes, logout). En móvil los canales se apilan.

- [ ] **Step 7: Tokens y materiales**

Paleta `#1a1a1c/#ede6d8/#e8a33d`; radios 2px; textura cepillada con `repeating-linear-gradient`; texto grabado con sombras claras/oscuras; cards inset; LED verde/rojo; animación de aguja VU sutil y `@media (prefers-reduced-motion: reduce)` la apaga.

- [ ] **Step 8:** tipos/registro/shell map; `npm run types && npm run build`.
- [ ] **Step 9:** render check 390/1440; nav de módulos scrolleable sin romper el body; patchbay abre/cierra; reduced motion.
- [ ] **Step 10:** commit `feat(themes): add rack shell`.

---

## Task 4: Pickers y QA cruzado

**Files:**
- Modify: `theme-picker.tsx`, `types.ts`, `registry.ts`
- Posibles fixes: CSS de los tres temas (no páginas, salvo bug real)

- [ ] **Step 1: Preview por tema**

Agregar `previewStyle?: 'editorial' | 'w98' | 'rack'` a `ThemeDefinition`; en el picker, variantes:
- editorial: wordmark serif + reglas.
- w98: mini ventana con titlebar y bisel.
- rack: mini panel con LED y knob.
Las otras cuatro mantienen el preview actual.

- [ ] **Step 2: Auditoría light**

Revisar en `editorial` y `w98`: `fitness/grocery`, `fitness/supplement`, `fitness/routines`, `inspiration/moodboard`, `user-info`, `ImageCard`, `Lightbox`, `PhotoStrip`. Arreglar con selectores `html[data-theme='…']` solo donde el contraste falle.

- [ ] **Step 3: Verificación completa**

```bash
npm run types
npm run lint
npm run format:check
npm run build
php artisan test --compact --filter=Appearance
```

- [ ] **Step 4: QA visual**

Con los 7 temas: `/settings/appearance`, `/dashboard`, `/today/week`, `/finance/dashboard`, `/fitness/gym` a 390/768/1440. Checklist: overflow, contraste, foco, Escape, skip link, menú primera visita, cambio de tema con menú abierto.

- [ ] **Step 5: Commit**

`git commit -m "feat(themes): polish pickers and cross-theme states"`
