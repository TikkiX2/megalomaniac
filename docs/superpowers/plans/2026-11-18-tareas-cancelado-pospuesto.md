# Tareas: Cancelado y Pospuesto — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Añadir los estados `Cancelled` ("Cancelado") y `Postponed` ("Pospuesto") a los tableros Personal y Freelance como columnas `is_done = true`, de modo que salgan de pendientes y sumen al % de avance.

**Architecture:** Son columnas nuevas de `task_board_columns` con `is_done = true`; la semántica existente (`scopePending`, dashboards, `Project::progress`) ya las trata como cerradas y computables. Se añaden a los defaults del servicio, se hace backfill de los tableros existentes con una migración idempotente y se eliminan los estados hardcodeados de la UI de Personal para que lea las columnas reales.

**Tech Stack:** Laravel 12 + Pest 4 + Inertia v2 + React 19 + Tailwind v4.

**Spec:** `docs/superpowers/specs/2026-11-18-tareas-cancelado-pospuesto-design.md`

## Global Constraints

- Repo y working directory: `/home/defaultuser/megalomaniac/app`.
- Keys exactas: `Cancelled` y `Postponed`. Labels exactos: `Cancelado` y `Pospuesto`. Colores: `rose` y `violet`. `is_done = true` en ambas. Se insertan al final, después de `Done`.
- Sin cambios de esquema ni dependencias nuevas.
- Tests con Pest y `RefreshDatabase`; todo texto nuevo de UI en español; Tailwind con tokens (`bg-card`, `border-border`, `text-muted-foreground`), sin hex nuevos.
- Comandos (PHP no está en el host; se ejecuta en contenedores):

```bash
# Tests de Pest (`-u 0:0`: la imagen corre como www-data y el storage montado
# pertenece al uid mapeado de root; sin esto fallan 141 tests por permisos)
docker run --rm -u 0:0 -v /home/defaultuser/megalomaniac/app:/var/www/megalomaniac -w /var/www/megalomaniac megalomaniac-prod php artisan test --compact --do-not-cache-result <ruta-del-test>

# Formato PHP (git no existe en la imagen: pasar rutas explícitas)
docker run --rm -u 0:0 -v /home/defaultuser/megalomaniac/app:/var/www/megalomaniac -w /var/www/megalomaniac megalomaniac-prod vendor/bin/pint <rutas> --format agent

# TypeScript / ESLint
docker run --rm -u "$(id -u):$(id -g)" -v /home/defaultuser/megalomaniac/app:/app -w /app node:22-bookworm-slim ./node_modules/.bin/tsc --noEmit
docker run --rm -u "$(id -u):$(id -g)" -v /home/defaultuser/megalomaniac/app:/app -w /app node:22-bookworm-slim ./node_modules/.bin/eslint <rutas>

# Build (la imagen build tiene node + php para Wayfinder; escribe public/build como root)
docker run --rm -v /home/defaultuser/megalomaniac/app:/app -w /app megalomaniac-build:latest npm run build
```

## Review Focus

1. Tableros existentes con columnas custom o reordenadas: el backfill no debe duplicar ni recolocar columnas (test de Task 2).
2. Crear o mover una tarea a `Cancelled`/`Postponed` cuando el proyecto aún no tiene esa columna: se copia del set por defecto y queda `is_done = true` (test de Task 1).
3. Desmarcar el checkbox de una tarea cancelada/pospuesta: vuelve a `Pending` con `is_done = false`, no se re-marca como hecha (test de Task 1).
4. `scopePending` excluye estas tareas y `Project::progress` las cuenta (test de Task 1).
5. Cambio de tipo personal ↔ freelance con tareas en las nuevas columnas: conservan `is_done = true` y un status válido, porque las keys existen en ambos defaults (test de Task 1 sobre `ProjectTypeService`).

---

### Task 1: Defaults con Cancelado y Pospuesto + semántica `is_done`

**Files:**
- Modify: `app/Services/TaskBoardColumnService.php:15-27`
- Modify: `tests/Feature/TaskBoardColumnServiceTest.php`
- Modify: `tests/Feature/ProjectColumnSeedTest.php`
- Modify: `tests/Feature/Tasks/TaskServiceTest.php`

**Interfaces:**
- Consumes: nada nuevo.
- Produces: `TaskBoardColumnService::PERSONAL_DEFAULTS` y `FREELANCE_DEFAULTS` con 5 entradas: `Pending|To Do`, `In Progress`, `Done`, `Cancelled`, `Postponed`; las dos últimas con `is_done => true`.

- [ ] **Step 1: Actualizar los tests existentes y añadir los nuevos (deben fallar)**

En `tests/Feature/TaskBoardColumnServiceTest.php`, cambiar las expectativas de 3 a 5 columnas:

```php
expect($columns)->toHaveCount(5)
    ->and($columns->pluck('key')->all())->toBe(['Pending', 'In Progress', 'Done', 'Cancelled', 'Postponed'])
    ->and($columns->firstWhere('key', 'Done')->is_done)->toBeTrue()
    ->and($columns->firstWhere('key', 'Cancelled')->is_done)->toBeTrue()
    ->and($columns->firstWhere('key', 'Postponed')->is_done)->toBeTrue();
```

Aplicar el mismo cambio a las demás expectativas del archivo: personal `['Pending', 'In Progress', 'Done', 'Cancelled', 'Postponed']`, freelance `['To Do', 'In Progress', 'Done', 'Cancelled', 'Postponed']`, y `->toHaveCount(5)` donde se cuenten columnas.

En `tests/Feature/ProjectColumnSeedTest.php`, actualizar ambos `toBe([...])` al mismo orden de 5 keys.

Añadir al final de `tests/Feature/Tasks/TaskServiceTest.php`:

```php
it('closes cancelled and postponed tasks and counts them in project progress', function () {
    $user = User::factory()->create();
    $project = Project::factory()->create(['user_id' => $user->id, 'type' => 'personal']);
    $service = app(TaskService::class);

    $cancelled = $service->create($user, ['title' => 'Cancelada', 'project_id' => $project->id], 'personal');
    $postponed = $service->create($user, ['title' => 'Pospuesta', 'project_id' => $project->id], 'personal');
    $open = $service->create($user, ['title' => 'Abierta', 'project_id' => $project->id], 'personal');

    $service->update($user, $cancelled, ['status' => 'Cancelled']);
    $service->update($user, $postponed, ['status' => 'Postponed']);

    expect($cancelled->fresh()->is_done)->toBeTrue()
        ->and($postponed->fresh()->is_done)->toBeTrue()
        ->and(ProjectTask::where('user_id', $user->id)->pending()->pluck('id')->all())->toBe([$open->id])
        ->and($project->fresh()->progress)->toBe(67);

    $service->update($user, $postponed, ['status' => 'Pending']);

    expect($postponed->fresh()->is_done)->toBeFalse()
        ->and($project->fresh()->progress)->toBe(33);
});

it('keeps cancelled and postponed tasks done after a project type change', function () {
    $user = User::factory()->create();
    $client = \App\Models\Client::factory()->create(['user_id' => $user->id]);
    $project = Project::factory()->create(['user_id' => $user->id, 'type' => 'personal', 'client_id' => null]);
    $service = app(TaskService::class);

    $task = $service->create($user, ['title' => 'Pospuesta', 'project_id' => $project->id], 'personal');
    $service->update($user, $task, ['status' => 'Postponed']);

    app(\App\Services\Projects\ProjectTypeService::class)->changeType($user, $project, 'freelance', $client->id);

    expect($task->fresh()->status)->toBe('Postponed')
        ->and($task->fresh()->is_done)->toBeTrue();
});
```

- [ ] **Step 2: Ejecutar los tests para verificar que fallan**

Run: `docker run --rm -u 0:0 -v /home/defaultuser/megalomaniac/app:/var/www/megalomaniac -w /var/www/megalomaniac megalomaniac-prod php artisan test --compact --do-not-cache-result tests/Feature/TaskBoardColumnServiceTest.php tests/Feature/ProjectColumnSeedTest.php tests/Feature/Tasks/TaskServiceTest.php`

Expected: FAIL; las columnas `Cancelled`/`Postponed` no existen y el conteo es 3.

- [ ] **Step 3: Añadir las columnas a los defaults**

En `app/Services/TaskBoardColumnService.php`, añadir al final de `PERSONAL_DEFAULTS` y `FREELANCE_DEFAULTS`:

```php
['key' => 'Cancelled', 'label' => 'Cancelado', 'color' => 'rose', 'is_done' => true],
['key' => 'Postponed', 'label' => 'Pospuesto', 'color' => 'violet', 'is_done' => true],
```

No cambiar el orden de las tres primeras entradas. No tocar `TaskFilterService::STATUSES` (`Hoy`/`Semana` solo listan tareas no cerradas, así que las nuevas keys nunca aparecen ahí).

- [ ] **Step 4: Ejecutar los tests para verificar que pasan**

Run: el comando del Step 2.

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add app/Services/TaskBoardColumnService.php tests/Feature/TaskBoardColumnServiceTest.php tests/Feature/ProjectColumnSeedTest.php tests/Feature/Tasks/TaskServiceTest.php docs/superpowers/specs/2026-11-18-tareas-cancelado-pospuesto-design.md docs/superpowers/plans/2026-11-18-tareas-cancelado-pospuesto.md
git commit -m "feat(tasks): add cancelled and postponed board columns"
```

---

### Task 2: Migración de backfill para tableros existentes

**Files:**
- Create: `database/migrations/2026_11_18_000001_add_cancelled_and_postponed_board_columns.php`
- Create: `tests/Feature/BoardColumnBackfillTest.php`

**Interfaces:**
- Consumes: las keys y labels definidos en Task 1.
- Produces: la migración `2026_11_18_000001_add_cancelled_and_postponed_board_columns` con `up()` y `down()`.

- [ ] **Step 1: Escribir el test que falla**

```php
<?php

use App\Models\Project;
use App\Models\ProjectTask;
use App\Models\TaskBoardColumn;
use App\Models\User;
use App\Services\TaskBoardColumnService;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->migration = require database_path('migrations/2026_11_18_000001_add_cancelled_and_postponed_board_columns.php');
});

it('backfills the new columns into existing scopes without duplicating them', function () {
    $user = User::factory()->create();
    $project = Project::factory()->create(['user_id' => $user->id, 'type' => 'personal']);
    TaskBoardColumnService::defaultColumnsFor($user);

    TaskBoardColumn::whereIn('key', ['Cancelled', 'Postponed'])->delete();

    $doneOrder = TaskBoardColumn::where('key', 'Done')->where('project_id', $project->id)->value('sort_order');

    $this->migration->up();
    $this->migration->up();

    $projectColumns = $project->boardColumns()->get();

    expect($projectColumns->pluck('key')->all())->toBe(['Pending', 'In Progress', 'Done', 'Cancelled', 'Postponed'])
        ->and($projectColumns->whereIn('key', ['Cancelled', 'Postponed'])->every(fn ($column) => $column->is_done))->toBeTrue()
        ->and($projectColumns->firstWhere('key', 'Cancelled')->sort_order)->toBeGreaterThan($doneOrder)
        ->and(TaskBoardColumn::where('user_id', $user->id)->whereNull('project_id')->whereIn('key', ['Cancelled', 'Postponed'])->count())->toBe(2);
});

it('moves tasks from the removed columns to Done on rollback', function () {
    $user = User::factory()->create();
    $project = Project::factory()->create(['user_id' => $user->id, 'type' => 'personal']);

    $task = ProjectTask::factory()->create([
        'user_id' => $user->id,
        'project_id' => $project->id,
        'status' => 'Postponed',
        'is_done' => true,
    ]);

    $this->migration->down();

    expect($task->fresh()->status)->toBe('Done')
        ->and($task->fresh()->is_done)->toBeTrue()
        ->and(TaskBoardColumn::whereIn('key', ['Cancelled', 'Postponed'])->exists())->toBeFalse();
});
```

- [ ] **Step 2: Ejecutar el test para verificar que falla**

Run: `docker run --rm -u 0:0 -v /home/defaultuser/megalomaniac/app:/var/www/megalomaniac -w /var/www/megalomaniac megalomaniac-prod php artisan test --compact --do-not-cache-result tests/Feature/BoardColumnBackfillTest.php`

Expected: FAIL con `Failed opening required ... 2026_11_18_000001_add_cancelled_and_postponed_board_columns.php`.

- [ ] **Step 3: Crear la migración**

Crear `database/migrations/2026_11_18_000001_add_cancelled_and_postponed_board_columns.php` con clase anónima y dos helpers privados:

```php
private array $columns = [
    ['key' => 'Cancelled', 'label' => 'Cancelado', 'color' => 'rose'],
    ['key' => 'Postponed', 'label' => 'Pospuesto', 'color' => 'violet'],
];
```

`up(): void` — obtener scopes con `DB::table('task_board_columns')->select('user_id', 'project_id')->distinct()->get()`. Para cada scope: leer sus keys y su `max('sort_order')`; insertar solo las que falten con `sort_order` incremental, `is_done => true`, `created_at`/`updated_at => now()`. Usar el mismo filtro de scope para ambos lados: `where('project_id', $scope->project_id)` cuando no sea null, si no `whereNull('project_id')`.

`down(): void` — por cada tarea con `status IN ('Cancelled','Postponed')`, resolver su columna destino: primera columna `is_done = true` del mismo scope (user + proyecto, o user + `project_id` null) cuya key no sea una de las dos, ordenada por `sort_order`; fallback `'Done'`. Actualizar la tarea a esa key con `is_done => true`. Después, borrar las filas `task_board_columns` con `key IN ('Cancelled','Postponed')`.

- [ ] **Step 4: Ejecutar el test para verificar que pasa**

Run: `docker run --rm -u 0:0 -v /home/defaultuser/megalomaniac/app:/var/www/megalomaniac -w /var/www/megalomaniac megalomaniac-prod php artisan test --compact --do-not-cache-result tests/Feature/BoardColumnBackfillTest.php`

Expected: PASS (2 tests).

- [ ] **Step 5: Formatear y commitear**

Run: `docker run --rm -u 0:0 -v /home/defaultuser/megalomaniac/app:/var/www/megalomaniac -w /var/www/megalomaniac megalomaniac-prod vendor/bin/pint database/migrations/2026_11_18_000001_add_cancelled_and_postponed_board_columns.php tests/Feature/BoardColumnBackfillTest.php --format agent`

```bash
git add database/migrations/2026_11_18_000001_add_cancelled_and_postponed_board_columns.php tests/Feature/BoardColumnBackfillTest.php
git commit -m "feat(tasks): backfill cancelled and postponed columns"
```

---

### Task 3: Detalle de tarea Personal con estados dinámicos

**Files:**
- Modify: `app/Http/Controllers/Personal/PersonalTaskController.php:134-146`
- Modify: `resources/js/pages/personal/tasks/Show.tsx:1-20,90-105`
- Modify: `tests/Feature/Personal/PersonalFlowTest.php`

**Interfaces:**
- Consumes: `TaskBoardColumnService::columnsFor(?Project $project, User $user): Collection<int, TaskBoardColumn>`.
- Produces: la página `personal/tasks/Show` recibe `boardColumns: BoardColumn[]`; el select de estado pinta una opción por columna (`value={column.key}`, texto `column.label`).

- [ ] **Step 1: Escribir el test que falla**

Añadir a `tests/Feature/Personal/PersonalFlowTest.php`:

```php
it('passes board columns with cancelled and postponed to the task detail page', function () {
    $project = Project::factory()->create(['type' => 'personal', 'user_id' => $this->user->id]);
    $task = ProjectTask::factory()->create([
        'user_id' => $this->user->id,
        'project_id' => $project->id,
        'status' => 'Pending',
        'is_done' => false,
    ]);

    $this->get("/personal/tasks/{$task->id}")
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('personal/tasks/Show')
            ->where('boardColumns', fn ($columns) => collect($columns)->pluck('key')->all() === ['Pending', 'In Progress', 'Done', 'Cancelled', 'Postponed']));
});
```

- [ ] **Step 2: Ejecutar el test para verificar que falla**

Run: `docker run --rm -u 0:0 -v /home/defaultuser/megalomaniac/app:/var/www/megalomaniac -w /var/www/megalomaniac megalomaniac-prod php artisan test --compact --do-not-cache-result tests/Feature/Personal/PersonalFlowTest.php --filter="task detail page"`

Expected: FAIL; la prop `boardColumns` no existe.

- [ ] **Step 3: Pasar `boardColumns` desde el controlador y pintar el select dinámico**

En `PersonalTaskController@show`, añadir a `Inertia::render`:

```php
'boardColumns' => TaskBoardColumnService::columnsFor($task->project, auth()->user())->values(),
```

En `Show.tsx`: importar `BoardColumn` desde `@/types/personal`, añadir `boardColumns: BoardColumn[]` a `Props`, recibirlo en el componente y reemplazar los tres `<SelectItem>` fijos del estado por:

```tsx
{boardColumns.map((column) => (
    <SelectItem key={column.id} value={column.key}>{column.label}</SelectItem>
))}
```

- [ ] **Step 4: Ejecutar el test y TypeScript**

Run: el comando del Step 2 y `docker run --rm -u "$(id -u):$(id -g)" -v /home/defaultuser/megalomaniac/app:/app -w /app node:22-bookworm-slim ./node_modules/.bin/tsc --noEmit`.

Expected: PASS y tsc sin errores.

- [ ] **Step 5: Commit**

```bash
git add app/Http/Controllers/Personal/PersonalTaskController.php resources/js/pages/personal/tasks/Show.tsx tests/Feature/Personal/PersonalFlowTest.php
git commit -m "feat(tasks): dynamic statuses in personal task detail"
```

---

### Task 4: Nueva tarea y filtros de Personal con columnas reales

**Files:**
- Modify: `resources/js/pages/personal/tasks/Index.tsx:84-88,162-176`
- Modify: `resources/js/components/personal/TaskFilters.tsx:7-10,44-55`

**Interfaces:**
- Consumes: `boardColumns: BoardColumn[]` que ya recibe `PersonalTasksIndex`; `task.status` guarda la `key` de la columna.
- Produces: `TaskFilters` acepta la prop `columns: BoardColumn[]`.

- [ ] **Step 1: Hacer dinámico el estado inicial y el select de "Nueva Tarea"**

En `Index.tsx`, cambiar el estado inicial del formulario para usar la primera columna:

```ts
const { data, setData, post, processing, reset, errors } = useForm({
    title: '',
    description: null as any,
    status: boardColumns[0]?.key ?? 'Pending',
    // resto sin cambios
});
```

En el select de Estado del diálogo, reemplazar los `<SelectItem>` fijos por:

```tsx
{boardColumns.map((column) => (
    <SelectItem key={column.id} value={column.key}>{column.label}</SelectItem>
))}
```

- [ ] **Step 2: Pasar las columnas a los filtros y pintarlas**

En `Index.tsx`, renderizar `<TaskFilters filters={filters} projects={projects} columns={boardColumns} />`.

En `TaskFilters.tsx`: importar `BoardColumn`, añadir `columns: BoardColumn[]` a `Props` y reemplazar los tres `<SelectItem>` de estado por el mapeo `columns`, conservando el `<SelectItem value="all">Todos</SelectItem>` al inicio.

- [ ] **Step 3: Verificar TypeScript y ESLint**

Run:

```bash
docker run --rm -u "$(id -u):$(id -g)" -v /home/defaultuser/megalomaniac/app:/app -w /app node:22-bookworm-slim ./node_modules/.bin/tsc --noEmit
docker run --rm -u "$(id -u):$(id -g)" -v /home/defaultuser/megalomaniac/app:/app -w /app node:22-bookworm-slim ./node_modules/.bin/eslint resources/js/pages/personal/tasks/Index.tsx resources/js/components/personal/TaskFilters.tsx
```

Expected: ambos sin errores.

- [ ] **Step 4: Commit**

```bash
git add resources/js/pages/personal/tasks/Index.tsx resources/js/components/personal/TaskFilters.tsx
git commit -m "feat(tasks): use board columns in personal task form and filters"
```

---

### Task 5: Vistas de Personal cerradas por `is_done` y color rose

**Files:**
- Modify: `resources/js/components/personal/views/TaskTable.tsx:16-44,60-85`
- Modify: `resources/js/components/personal/views/TaskList.tsx:14-55`
- Modify: `resources/js/components/personal/views/TaskTimeline.tsx:55-70`
- Modify: `resources/js/components/tasks/ColumnManager.tsx:28-46`

**Interfaces:**
- Consumes: `PersonalTask.is_done: boolean` y las keys `Cancelled`/`Postponed` de Task 1.
- Produces: `columnDotClass`/`columnAccentClass` reconocen `rose`.

- [ ] **Step 1: Reemplazar las comprobaciones por lista de estados**

En `TaskTable.tsx`, `TaskList.tsx` y `TaskTimeline.tsx`, sustituir cada `['Done', 'Completada', 'Completed'].includes(task.status)` por `task.is_done`. En los toggles de `TaskTable`/`TaskList`, la condición queda:

```ts
const isDone = task.is_done;
router.patch(`/personal/tasks/${task.id}`, { status: isDone ? 'Pending' : 'Done' }, { preserveScroll: true });
```

- [ ] **Step 2: Añadir estilos de badge para las nuevas keys**

En `statusStyle` de `TaskTable.tsx`, añadir:

```ts
'Cancelled': 'bg-rose-500/20 text-rose-500 border-rose-500/20',
'Postponed': 'bg-violet-500/20 text-violet-400 border-violet-500/20',
```

- [ ] **Step 3: Añadir rose a la paleta de columnas**

En `ColumnManager.tsx`: añadir `'rose'` a `COLUMN_COLORS`, y a `DOT_CLASSES` / `ACCENT_CLASSES` las entradas `rose: 'bg-rose-500'` y `rose: 'border-rose-500/20'`.

- [ ] **Step 4: Verificar TypeScript y ESLint**

Run:

```bash
docker run --rm -u "$(id -u):$(id -g)" -v /home/defaultuser/megalomaniac/app:/app -w /app node:22-bookworm-slim ./node_modules/.bin/tsc --noEmit
docker run --rm -u "$(id -u):$(id -g)" -v /home/defaultuser/megalomaniac/app:/app -w /app node:22-bookworm-slim ./node_modules/.bin/eslint resources/js/components/personal/views resources/js/components/tasks/ColumnManager.tsx
```

Expected: ambos sin errores.

- [ ] **Step 5: Commit**

```bash
git add resources/js/components/personal/views resources/js/components/tasks/ColumnManager.tsx
git commit -m "feat(tasks): style closed tasks by is_done and add rose columns"
```

---

### Task 6: Verificación final

**Files:**
- Sin archivos nuevos; corrige lo que falle.

- [ ] **Step 1: Suite completa de Pest**

Run: `docker run --rm -u 0:0 -v /home/defaultuser/megalomaniac/app:/var/www/megalomaniac -w /var/www/megalomaniac megalomaniac-prod php artisan test --compact --do-not-cache-result`

Expected: toda la suite en verde. Si algún test asumía 3 columnas o posiciones fijas, actualizarlo a las 5 keys del orden acordado.

- [ ] **Step 2: Formato PHP de los archivos tocados**

Run: `docker run --rm -u 0:0 -v /home/defaultuser/megalomaniac/app:/var/www/megalomaniac -w /var/www/megalomaniac megalomaniac-prod vendor/bin/pint app/Services/TaskBoardColumnService.php app/Http/Controllers/Personal/PersonalTaskController.php database/migrations/2026_11_18_000001_add_cancelled_and_postponed_board_columns.php tests/Feature/TaskBoardColumnServiceTest.php tests/Feature/ProjectColumnSeedTest.php tests/Feature/Tasks/TaskServiceTest.php tests/Feature/BoardColumnBackfillTest.php tests/Feature/Personal/PersonalFlowTest.php --format agent`

Expected: sin cambios pendientes o cambios aplicados; volver a ejecutar la suite si toca algún archivo.

- [ ] **Step 3: TypeScript, ESLint y build**

Run:

```bash
docker run --rm -u "$(id -u):$(id -g)" -v /home/defaultuser/megalomaniac/app:/app -w /app node:22-bookworm-slim ./node_modules/.bin/tsc --noEmit
docker run --rm -u "$(id -u):$(id -g)" -v /home/defaultuser/megalomaniac/app:/app -w /app node:22-bookworm-slim ./node_modules/.bin/eslint resources/js/pages/personal resources/js/components/personal resources/js/components/tasks/ColumnManager.tsx
docker run --rm -v /home/defaultuser/megalomaniac/app:/app -w /app megalomaniac-build:latest npm run build
```

Expected: tsc y eslint sin errores; build termina con `built in ...`.

- [ ] **Step 4: Commit final si hubo correcciones**

```bash
git add -A
git commit -m "chore(tasks): verify cancelled and postponed states"
```
