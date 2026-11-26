# Proyectos: Pospuesto freelance y filtro múltiple personal — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Añadir el estado `postponed` (Pospuesto, pseudo-finalizado) a los proyectos freelance y un filtro de estado múltiple en Proyectos Personales que arranca en `in_progress`, con una definición única de estados por lenguaje.

**Architecture:** Enum PHP `ProjectStatus` con labels/colores/activo y módulo TS equivalente; validaciones, scopes, formularios, badges y filtro leen de ahí. El índice personal normaliza `?status[]=` a un array validado y aplica `whereIn`; sin parámetro usa `['in_progress']`.

**Tech Stack:** Laravel 12 + Pest 4 + Inertia v2 + React 19 + Radix DropdownMenu + Tailwind v4.

**Spec:** `docs/superpowers/specs/2026-11-25-proyectos-pospuesto-filtro-personal-design.md`

## Global Constraints

- Repo y working directory: `/home/defaultuser/megalomaniac/app`.
- `postponed` = label `Pospuesto`, color `sky`, **no activo** y **no completado**.
- Estados personales: `pending`, `in_progress`, `completed`, `cancelled`, `maintenance` (+ legacy `active`, `archived` aceptados en validación, fuera de la UI).
- Estados freelance: los cinco personales + `postponed`.
- Query del filtro: `status[]`; sin parámetro ⇒ `['in_progress']`; `status[]=all` o lista inválida/vacía ⇒ sin filtro.
- Sin cambios de esquema ni dependencias nuevas. No se ejecuta `npm run build` sobre `public/build` en las tareas: esta carpeta es producción y el build se hará en el despliegue, junto con la imagen, para no publicar frontend nuevo contra backend viejo.
- Comandos (con `-u 0:0` por permisos del storage):

```bash
docker run --rm -u 0:0 -v /home/defaultuser/megalomaniac/app:/var/www/megalomaniac -w /var/www/megalomaniac megalomaniac-prod php artisan test --compact --do-not-cache-result <ruta>
docker run --rm -u 0:0 -v /home/defaultuser/megalomaniac/app:/var/www/megalomaniac -w /var/www/megalomaniac megalomaniac-prod vendor/bin/pint <rutas> --format agent
docker run --rm -u "$(id -u):$(id -g)" -v /home/defaultuser/megalomaniac/app:/app -w /app node:22-bookworm-slim ./node_modules/.bin/tsc --noEmit
docker run --rm -u "$(id -u):$(id -g)" -v /home/defaultuser/megalomaniac/app:/app -w /app node:22-bookworm-slim ./node_modules/.bin/eslint <rutas>
```

## Review Focus

1. Entrar a `/personal/projects` sin proyectos `in_progress`: el filtro debe seguir visible y el vacío no debe mentir con "no hay proyectos" (test del filtro en Task 3; copy en la UI).
2. Buscar con estados seleccionados: la búsqueda no debe perder la selección (test combinado en Task 3).
3. Desmarcar el último estado: debe mostrar todos (`all`), no una lista vacía que el servidor interpreta como error (test de `all` en Task 3).
4. Proyectos legacy `active`/`archived`: siguen siendo válidos al actualizar y aparecen con "Todos", pero no por defecto (test en Task 1/3).
5. Pospuesto no debe inflar `active_projects` ni `completed_projects` del dashboard freelance (test en Task 1).

---

### Task 1: Enum `ProjectStatus`, scope activo y validaciones

**Files:**
- Create: `app/Projects/Enums/ProjectStatus.php`
- Modify: `app/Models/Project.php:62-70`
- Modify: `app/Http/Requests/Personal/StorePersonalProjectRequest.php:21`
- Modify: `app/Http/Requests/Personal/UpdatePersonalProjectRequest.php:21`
- Modify: `app/Http/Requests/Api/StoreProjectRequest.php:20`
- Modify: `app/Http/Requests/Api/StorePersonalProjectRequest.php:19`
- Modify: `app/Http/Controllers/Freelance/ProjectController.php:65,155`
- Modify: `app/Mcp/Tools/PersonalProjectWriteTool.php:36`
- Test: `tests/Feature/Projects/ProjectStatusTest.php`
- Test: `tests/Feature/Freelance/ProjectTest.php`
- Test: `tests/Feature/Personal/PersonalFlowTest.php`

**Interfaces:**
- Consumes: nada.
- Produces: `App\Projects\Enums\ProjectStatus` (backed string) con casos `Pending`, `InProgress`, `Completed`, `Cancelled`, `Maintenance`, `Postponed`; métodos `label(): string`, `color(): string`, `isActive(): bool`, `isCompleted(): bool`, `isPseudoFinal(): bool`, `values(): array<int,string>`, `activeValues(): array<int,string>`, `personalValues(): array<int,string>`, `freelanceValues(): array<int,string>`.

- [ ] **Step 1: Escribir los tests que fallan**

Crear `tests/Feature/Projects/ProjectStatusTest.php`:

```php
<?php

use App\Models\Project;
use App\Models\User;
use App\Projects\Enums\ProjectStatus;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

it('defines labels, colors and active states', function () {
    expect(ProjectStatus::Postponed->label())->toBe('Pospuesto')
        ->and(ProjectStatus::Postponed->color())->toBe('sky')
        ->and(ProjectStatus::Postponed->isActive())->toBeFalse()
        ->and(ProjectStatus::Postponed->isCompleted())->toBeFalse()
        ->and(ProjectStatus::Postponed->isPseudoFinal())->toBeTrue()
        ->and(ProjectStatus::activeValues())->toBe(['pending', 'in_progress', 'maintenance'])
        ->and(ProjectStatus::personalValues())->toBe(['pending', 'in_progress', 'completed', 'cancelled', 'maintenance'])
        ->and(ProjectStatus::freelanceValues())->toBe(['pending', 'in_progress', 'completed', 'cancelled', 'maintenance', 'postponed']);
});

it('excludes postponed projects from the active scope', function () {
    $user = User::factory()->create();

    $active = Project::factory()->create(['user_id' => $user->id, 'type' => 'personal', 'status' => 'in_progress']);
    Project::factory()->create(['user_id' => $user->id, 'type' => 'personal', 'status' => 'postponed']);
    Project::factory()->create(['user_id' => $user->id, 'type' => 'personal', 'status' => 'cancelled']);

    expect(Project::where('user_id', $user->id)->active()->pluck('id')->all())->toBe([$active->id]);
});
```

En `tests/Feature/Freelance/ProjectTest.php`, añadir:

```php
test('project accepts postponed status', function () {
    $user = User::factory()->create();
    $client = Client::factory()->create(['user_id' => $user->id]);
    $currency = Currency::where('code', 'USD')->first() ?? Currency::factory()->create(['code' => 'USD']);

    actingAs($user)
        ->post(route('freelance.projects.store'), [
            'client_id' => $client->id,
            'name' => 'Pospuesto',
            'status' => 'postponed',
            'currency_id' => $currency->id,
            'total_amount' => 100,
        ])
        ->assertRedirect();

    assertDatabaseHas('projects', ['name' => 'Pospuesto', 'status' => 'postponed']);
});

test('project rejects an unknown status', function () {
    $user = User::factory()->create();
    $client = Client::factory()->create(['user_id' => $user->id]);
    $currency = Currency::where('code', 'USD')->first() ?? Currency::factory()->create(['code' => 'USD']);

    actingAs($user)
        ->post(route('freelance.projects.store'), [
            'client_id' => $client->id,
            'name' => 'Malo',
            'status' => 'invented',
            'currency_id' => $currency->id,
            'total_amount' => 100,
        ])
        ->assertSessionHasErrors('status');
});

test('postponed freelance projects are not active', function () {
    $user = User::factory()->create();
    Project::factory()->create(['user_id' => $user->id, 'type' => 'freelance', 'status' => 'postponed']);
    Project::factory()->create(['user_id' => $user->id, 'type' => 'freelance', 'status' => 'in_progress']);

    actingAs($user)
        ->get(route('freelance.dashboard'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->where('stats.active_projects', 1));
});
```

En `tests/Feature/Personal/PersonalFlowTest.php`, añadir:

```php
it('rejects postponed for personal projects', function () {
    $this->post('/personal/projects', ['name' => 'No', 'status' => 'postponed'])
        ->assertSessionHasErrors('status');
});

it('still accepts legacy active and archived statuses on update', function () {
    $project = Project::factory()->create(['user_id' => $this->user->id, 'type' => 'personal']);

    $this->put("/personal/projects/{$project->id}", ['name' => 'Legacy', 'status' => 'archived'])
        ->assertRedirect();

    expect($project->fresh()->status)->toBe('archived');
});
```

- [ ] **Step 2: Ejecutar los tests para verificar que fallan**

Run: `docker run --rm -u 0:0 -v /home/defaultuser/megalomaniac/app:/var/www/megalomaniac -w /var/www/megalomaniac megalomaniac-prod php artisan test --compact --do-not-cache-result tests/Feature/Projects/ProjectStatusTest.php tests/Feature/Freelance/ProjectTest.php tests/Feature/Personal/PersonalFlowTest.php`

Expected: FAIL; la clase `ProjectStatus` no existe y las validaciones rechazan `postponed`.

- [ ] **Step 3: Crear el enum**

`app/Projects/Enums/ProjectStatus.php`: enum backed string con los seis casos y los métodos del bloque Interfaces. `isActive()` compara contra `Pending`, `InProgress`, `Maintenance`; `isCompleted()` contra `Completed`; `isPseudoFinal()` contra `Cancelled` y `Postponed`. `personalValues()` fija el orden `pending, in_progress, completed, cancelled, maintenance`; `freelanceValues()` añade `postponed` al final.

- [ ] **Step 4: Usar el enum en scopes y validaciones**

- `Project::scopeActive()`: `whereIn('status', ProjectStatus::activeValues())`.
- `StorePersonalProjectRequest` / `UpdatePersonalProjectRequest`: `'status' => ['nullable', Rule::in([...ProjectStatus::personalValues(), 'active', 'archived'])]`.
- `Api\StorePersonalProjectRequest`: `'status' => ['sometimes', 'string', Rule::in([...ProjectStatus::personalValues(), 'archived'])]`.
- `Api\StoreProjectRequest`: `Rule::in([...ProjectStatus::freelanceValues(), 'archived'])`.
- `Freelance\ProjectController` store/update (líneas 65 y 155): `'status' => ['required', Rule::in(ProjectStatus::freelanceValues())]`.
- `PersonalProjectWriteTool` línea 36: descripción `Status: pending, in_progress, completed, cancelled, maintenance, postponed, archived`.

- [ ] **Step 5: Ejecutar los tests para verificar que pasan**

Run: el comando del Step 2.

Expected: PASS.

- [ ] **Step 6: Formatear y commitear**

```bash
docker run --rm -u 0:0 -v /home/defaultuser/megalomaniac/app:/var/www/megalomaniac -w /var/www/megalomaniac megalomaniac-prod vendor/bin/pint app/Projects/Enums/ProjectStatus.php app/Models/Project.php app/Http/Requests/Personal app/Http/Requests/Api/StoreProjectRequest.php app/Http/Requests/Api/StorePersonalProjectRequest.php app/Http/Controllers/Freelance/ProjectController.php app/Mcp/Tools/PersonalProjectWriteTool.php tests/Feature/Projects/ProjectStatusTest.php tests/Feature/Freelance/ProjectTest.php tests/Feature/Personal/PersonalFlowTest.php --format agent
git add app tests
git commit -m "feat(projects): add postponed status and shared project status enum"
```

---

### Task 2: Módulo TS de estados y UI de proyectos

**Files:**
- Create: `resources/js/lib/project-status.ts`
- Modify: `resources/js/pages/personal/projects/Index.tsx:17-52,76-95,130-145`
- Modify: `resources/js/pages/personal/projects/Form.tsx:65-80`
- Modify: `resources/js/pages/freelance/projects/Form.tsx:150-168`
- Modify: `resources/js/pages/freelance/projects/Index.tsx:52-61`
- Modify: `resources/js/pages/freelance/projects/Show.tsx:48-60`

**Interfaces:**
- Consumes: valores y labels acordados en Task 1.
- Produces: `resources/js/lib/project-status.ts` con `PROJECT_STATUSES`, `PERSONAL_PROJECT_STATUSES`, `FREELANCE_PROJECT_STATUSES`, `projectStatusLabel(value: string): string`, `projectStatusBadgeClass(value: string): string`.

- [ ] **Step 1: Crear el módulo compartido**

`resources/js/lib/project-status.ts`: array `PROJECT_STATUSES` con `{ value, label, color }`, en el orden `pending, in_progress, completed, cancelled, maintenance, postponed` y colores `amber, primary, emerald, rose, violet, sky`. `PERSONAL_PROJECT_STATUSES` = todos menos `postponed`; `FREELANCE_PROJECT_STATUSES` = todos. `projectStatusLabel` devuelve el label o el value; `projectStatusBadgeClass` devuelve clases Tailwind por color (`bg-<color>-500/20 text-<color>-500 border-<color>-500/20`, con `primary` usando `bg-primary/20 text-primary border-primary/20`) y `bg-muted text-muted-foreground` como fallback.

- [ ] **Step 2: Sustituir mapas y opciones duplicadas**

- `personal/projects/Index.tsx`: borrar `getStatusStyle`; usar `projectStatusBadgeClass` y `projectStatusLabel` en la tarjeta (badge y texto de estado); el select del diálogo de creación itera `PERSONAL_PROJECT_STATUSES`.
- `personal/projects/Form.tsx`: el select de estado itera `PERSONAL_PROJECT_STATUSES`.
- `freelance/projects/Form.tsx`: el select itera `FREELANCE_PROJECT_STATUSES` (incluye Pospuesto).
- `freelance/projects/Index.tsx` y `freelance/projects/Show.tsx`: `getStatusBadge` usa `projectStatusBadgeClass` + `projectStatusLabel`.

- [ ] **Step 3: Verificar TypeScript y ESLint**

Run:

```bash
docker run --rm -u "$(id -u):$(id -g)" -v /home/defaultuser/megalomaniac/app:/app -w /app node:22-bookworm-slim ./node_modules/.bin/tsc --noEmit
docker run --rm -u "$(id -u):$(id -g)" -v /home/defaultuser/megalomaniac/app:/app -w /app node:22-bookworm-slim ./node_modules/.bin/eslint resources/js/lib/project-status.ts resources/js/pages/personal/projects resources/js/pages/freelance/projects
```

Expected: tsc sin errores; ESLint sin errores nuevos (si aparecen errores preexistentes, comprobar contra `git show HEAD:<archivo>` y anotarlo).

- [ ] **Step 4: Commit**

```bash
git add resources/js/lib/project-status.ts resources/js/pages/personal/projects resources/js/pages/freelance/projects
git commit -m "feat(projects): share project status labels and add postponed to freelance UI"
```

---

### Task 3: Filtro múltiple en Proyectos Personales

**Files:**
- Modify: `app/Http/Controllers/Personal/PersonalProjectController.php:18-41`
- Modify: `resources/js/pages/personal/projects/Index.tsx:12-38,113-120,122-141`
- Test: `tests/Feature/Personal/PersonalFlowTest.php`

**Interfaces:**
- Consumes: `ProjectStatus::personalValues()` y `projectStatusLabel()`.
- Produces: prop `filters.status: string[]` (nunca undefined; `['all']` cuando no hay filtro).

- [ ] **Step 1: Escribir los tests que fallan**

Añadir a `tests/Feature/Personal/PersonalFlowTest.php`:

```php
it('filters personal projects to in_progress by default', function () {
    Project::factory()->create(['type' => 'personal', 'user_id' => $this->user->id, 'status' => 'in_progress', 'name' => 'Activo']);
    Project::factory()->create(['type' => 'personal', 'user_id' => $this->user->id, 'status' => 'pending', 'name' => 'Pendiente']);

    $this->get('/personal/projects')
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('filters.status', ['in_progress'])
            ->where('projects.data', fn ($rows) => collect($rows)->pluck('name')->all() === ['Activo']));
});

it('filters personal projects by multiple statuses', function () {
    Project::factory()->create(['type' => 'personal', 'user_id' => $this->user->id, 'status' => 'pending']);
    Project::factory()->create(['type' => 'personal', 'user_id' => $this->user->id, 'status' => 'completed']);
    Project::factory()->create(['type' => 'personal', 'user_id' => $this->user->id, 'status' => 'cancelled']);

    $this->get('/personal/projects?status[]=pending&status[]=completed')
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('filters.status', ['pending', 'completed'])
            ->where('projects.data', fn ($rows) => collect($rows)->pluck('status')->sort()->values()->all() === ['completed', 'pending']));
});

it('shows every status when the filter is all', function () {
    Project::factory()->create(['type' => 'personal', 'user_id' => $this->user->id, 'status' => 'archived', 'name' => 'Archivado']);
    Project::factory()->create(['type' => 'personal', 'user_id' => $this->user->id, 'status' => 'postponed', 'name' => 'Pospuesto']);

    $this->get('/personal/projects?status[]=all')
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('filters.status', ['all'])
            ->where('projects.data', fn ($rows) => collect($rows)->pluck('name')->sort()->values()->all() === ['Archivado', 'Pospuesto']));
});

it('ignores invalid statuses and combines search with the filter', function () {
    Project::factory()->create(['type' => 'personal', 'user_id' => $this->user->id, 'status' => 'pending', 'name' => 'Alpha Pendiente']);
    Project::factory()->create(['type' => 'personal', 'user_id' => $this->user->id, 'status' => 'completed', 'name' => 'Alpha Completado']);
    Project::factory()->create(['type' => 'personal', 'user_id' => $this->user->id, 'status' => 'pending', 'name' => 'Beta']);

    $this->get('/personal/projects?status[]=nope')
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('filters.status', ['all'])
            ->where('projects.data', fn ($rows) => collect($rows)->count() === 3));

    $this->get('/personal/projects?status[]=pending&search=Alpha')
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('projects.data', fn ($rows) => collect($rows)->pluck('name')->all() === ['Alpha Pendiente']));
});
```

Además, en los tests existentes `lists personal projects` y `orders personal projects by sort_order`, añadir `'status' => 'in_progress'` a los proyectos personales creados (el nuevo default oculta el resto).

- [ ] **Step 2: Ejecutar los tests para verificar que fallan**

Run: `docker run --rm -u 0:0 -v /home/defaultuser/megalomaniac/app:/var/www/megalomaniac -w /var/www/megalomaniac megalomaniac-prod php artisan test --compact --do-not-cache-result tests/Feature/Personal/PersonalFlowTest.php --filter="filters personal projects|shows every status|ignores invalid"`

Expected: FAIL; el controlador aún filtra por un único `status` y el default no existe.

- [ ] **Step 3: Implementar el filtro en el controlador**

En `PersonalProjectController@index`, antes de la query:

```php
$requestedStatuses = $request->input('status', ['in_progress']);
$requestedStatuses = is_array($requestedStatuses) ? $requestedStatuses : [$requestedStatuses];
$statuses = array_values(array_intersect($requestedStatuses, ProjectStatus::personalValues()));
$showAll = in_array('all', $requestedStatuses, true) || $statuses === [];
```

La query usa `->when(! $showAll, fn ($query) => $query->whereIn('status', $statuses))`. `filters` pasa `'status' => $showAll ? ['all'] : $statuses`.

- [ ] **Step 4: Implementar el desplegable de estados**

En `PersonalProjectsIndex`:

- Props: `filters: { status?: string[]; search?: string }`.
- `const selected = filters.status ?? ['in_progress'];`
- `const navigate = (next: string[], searchValue = search) => router.get('/personal/projects', { search: searchValue || undefined, status: next }, { preserveState: true, replace: true });`
- `handleSearch` llama a `navigate(selected, value)`.
- En la barra de filtros (junto al buscador), `DropdownMenu` con `DropdownMenuCheckboxItem` por cada `PERSONAL_PROJECT_STATUSES`: `checked={selected.includes(value)}`; al cambiar, si `selected` incluye `all` se parte de `[]`, se alterna el value y si el resultado queda vacío se envía `['all']`.
- Trigger: `Button variant="outline"` con `ListFilter` (lucide) y texto `Estado: Todos` o `Estado: <label>` (si hay más de uno, `<n> estados`).
- Un `DropdownMenuItem` "Todos" que llama a `navigate(['all'])`.
- Estado vacío: si `projects.data.length === 0`, mostrar "No hay proyectos con este filtro." cuando `selected` no sea `['all']`, y mantener "Crea el primero." solo con "Todos".

- [ ] **Step 5: Ejecutar tests y TypeScript**

Run:

```bash
docker run --rm -u 0:0 -v /home/defaultuser/megalomaniac/app:/var/www/megalomaniac -w /var/www/megalomaniac megalomaniac-prod php artisan test --compact --do-not-cache-result tests/Feature/Personal/PersonalFlowTest.php
docker run --rm -u "$(id -u):$(id -g)" -v /home/defaultuser/megalomaniac/app:/app -w /app node:22-bookworm-slim ./node_modules/.bin/tsc --noEmit
docker run --rm -u "$(id -u):$(id -g)" -v /home/defaultuser/megalomaniac/app:/app -w /app node:22-bookworm-slim ./node_modules/.bin/eslint resources/js/pages/personal/projects/Index.tsx
```

Expected: Pest PASS; tsc limpio; ESLint sin errores nuevos.

- [ ] **Step 6: Commit**

```bash
git add app/Http/Controllers/Personal/PersonalProjectController.php resources/js/pages/personal/projects/Index.tsx tests/Feature/Personal/PersonalFlowTest.php
git commit -m "feat(projects): multi-select status filter for personal projects"
```

---

### Task 4: Verificación final

**Files:** sin archivos nuevos; corrige lo que falle.

- [ ] **Step 1: Suite completa**

Run: `docker run --rm -u 0:0 -v /home/defaultuser/megalomaniac/app:/var/www/megalomaniac -w /var/www/megalomaniac megalomaniac-prod php artisan test --compact --do-not-cache-result`

Expected: toda la suite en verde. Actualizar cualquier test que asuma el listado personal sin filtro.

- [ ] **Step 2: Pint**

Run: `docker run --rm -u 0:0 -v /home/defaultuser/megalomaniac/app:/var/www/megalomaniac -w /var/www/megalomaniac megalomaniac-prod vendor/bin/pint app/Projects app/Models/Project.php app/Http/Requests app/Http/Controllers/Personal app/Http/Controllers/Freelance/ProjectController.php app/Mcp/Tools/PersonalProjectWriteTool.php tests/Feature/Projects tests/Feature/Freelance/ProjectTest.php tests/Feature/Personal/PersonalFlowTest.php --format agent`

Expected: `{"tool":"pint","result":"passed"}` o cambios aplicados; re-ejecutar la suite si toca archivos.

- [ ] **Step 3: TypeScript y ESLint**

Run:

```bash
docker run --rm -u "$(id -u):$(id -g)" -v /home/defaultuser/megalomaniac/app:/app -w /app node:22-bookworm-slim ./node_modules/.bin/tsc --noEmit
docker run --rm -u "$(id -u):$(id -g)" -v /home/defaultuser/megalomaniac/app:/app -w /app node:22-bookworm-slim ./node_modules/.bin/eslint resources/js/lib/project-status.ts resources/js/pages/personal/projects resources/js/pages/freelance/projects
```

Expected: tsc limpio; ESLint sin errores nuevos respecto a `HEAD`.

- [ ] **Step 4: Commit final si hubo correcciones**

```bash
git add -A
git commit -m "chore(projects): verify postponed status and personal status filter"
```

El build y el despliegue se hacen aparte, con autorización: `npm run build` sobre `public/build` publica al instante en producción y exige reconstruir la imagen y reiniciar `app`/`worker`/`scheduler` en el mismo paso.
