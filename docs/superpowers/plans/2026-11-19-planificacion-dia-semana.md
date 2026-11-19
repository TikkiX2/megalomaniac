# Planeo de día y semana — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Convertir el día en una secuencia única sin tope (tareas, obligaciones y sesiones de media) con reglas semanales que se materializan, cadenas "después de X" y progreso de media de un toque.

**Architecture:** `plan_rules` guarda el patrón semanal y `PlanDayService` materializa ocurrencias en `day_items` (idempotente por `(day_id, rule_id)`). Cada ocurrencia se edita sola, con "aplicar a todos" explícito hacia la regla. Los ítems se agrupan en el cliente por `anchor`; los encadenados se anidan por `after_item_id`. La semana edita reglas y conserva la bandeja `in_week`.

**Tech Stack:** Laravel 12, Inertia v2, React 19, Tailwind v4, Pest 4, SQLite (tests) / Postgres (prod).

**Spec:** `docs/superpowers/specs/2026-11-19-planificacion-dia-semana-design.md`

## Global Constraints

- PHP no está en el host: todo comando PHP corre en `megalomaniac-prod` con el repo montado. Node corre en `megalomaniac-build`.
- Test: `docker run --rm -v "$PWD":/var/www/megalomaniac -w /var/www/megalomaniac megalomaniac-prod php artisan test --compact`
- Pint: `docker run --rm -v "$PWD":/var/www/megalomaniac -w /var/www/megalomaniac megalomaniac-prod php vendor/bin/pint --dirty --format agent`
- Frontend: `docker run --rm -v "$PWD":/var/www/megalomaniac -w /var/www/megalomaniac megalomaniac-build npm run types` y `... npm run build`
- Fechas siempre con `$request->user()->localTimezone()`; nunca `now()` sin zona para el día del usuario.
- Tokens Ember existentes (`bg-card`, `border-border`, `text-primary`, `text-muted-foreground`); sin hex nuevos.
- Estados de ítem: `pending` | `done` | `released` (`released` = salteado esta fecha).
- `queue_items` y `/today/queue` no se tocan.
- Commits convencionales, uno por tarea.

## Review Focus

1. **Doble carga del día**: `GET /today` dos veces seguidas no debe duplicar ocurrencias (índice único `(day_id, rule_id)` + `ensure` idempotente).
2. **Borde de medianoche con zona del usuario**: un usuario en `America/Argentina/Buenos_Aires` a las 22:00 de hoy no debe materializar el día siguiente ni saltear el actual.
3. **Cadenas inválidas**: `after_item_id` de otro día, auto-referencia o ciclo (`A→B→A`) responden 422; una regla encadenada a una regla que no corre ese weekday nace sin cadena.
4. **Media sin datos completos**: obra borrada, `progress_unit` null, `progress_total` menor que el delta, `duration_min` null; nada debe romper ni inflar el progreso al desmarcar.
5. **Datos previos al deploy**: días viejos con `position` 1–3 y `released` invisible, y blocks convertidos en ítems reales; el día debe seguir abriendo y mostrando todo.

---

### Task 1: Tabla `plan_rules`, modelo y factory

**Files:**
- Create: `database/migrations/2026_11_19_120000_create_plan_rules_table.php`
- Create: `app/Models/PlanRule.php`
- Create: `database/factories/PlanRuleFactory.php`
- Test: `tests/Feature/Today/PlanRuleTest.php`

**Interfaces:**
- Produces: `PlanRule` con `KINDS = ['obligation','task','media']`, casts `weekdays => array`, `active => boolean`, `position => int`, relaciones `task()`, `mediaEntry()`, `afterRule()`, `chainedRules()`, `occurrences()`, scope `activeForWeekday(int $weekday)`.

- [ ] **Step 1: Escribir el test que falla**

```php
// tests/Feature/Today/PlanRuleTest.php
use App\Models\PlanRule;
use App\Models\User;

test('plan rule castea weekdays y expone relaciones', function () {
    $user = User::factory()->create();
    $rule = PlanRule::factory()->create([
        'user_id' => $user->id,
        'title' => 'Lavar ropa',
        'weekdays' => [2],
    ]);

    expect($rule->fresh()->weekdays)->toBe([2]);
    expect($rule->kind)->toBe('obligation');
    expect($rule->active)->toBeTrue();
});

test('scope activeForWeekday filtra por dia y por activa', function () {
    $user = User::factory()->create();
    PlanRule::factory()->create(['user_id' => $user->id, 'weekdays' => [2], 'active' => true]);
    PlanRule::factory()->create(['user_id' => $user->id, 'weekdays' => [2], 'active' => false]);
    PlanRule::factory()->create(['user_id' => $user->id, 'weekdays' => [3], 'active' => true]);

    expect(PlanRule::query()->activeForWeekday(2)->count())->toBe(1);
});
```

- [ ] **Step 2: Correr y verificar que falla**

`docker run --rm -v "$PWD":/var/www/megalomaniac -w /var/www/megalomaniac megalomaniac-prod php artisan test --compact --filter=PlanRuleTest`
Expected: FAIL, `Class "App\Models\PlanRule" not found`.

- [ ] **Step 3: Implementar migración, modelo y factory**

Migración: `id`, `foreignId('user_id')->constrained()->cascadeOnDelete()`, `string('title', 160)`, `string('kind', 20)->default('obligation')`, `foreignId('task_id')->nullable()->constrained('project_tasks')->nullOnDelete()`, `foreignId('media_entry_id')->nullable()->constrained('media_entries')->nullOnDelete()`, `json('weekdays')`, `string('anchor', 20)->default('no_anchor')`, `foreignId('after_rule_id')->nullable()->constrained('plan_rules')->nullOnDelete()`, `time('start_time')->nullable()`, `unsignedSmallInteger('duration_min')->nullable()`, `integer('position')->default(0)`, `boolean('active')->default(true)`, `timestamps()`, índices `(user_id, active)` y `(user_id, position)`.

`PlanRule`: `$fillable` con todas las columnas menos `id`; `casts()` con `weekdays => 'array'`; `booted()` valida `kind ∈ KINDS`, `weekdays` array de 1–7 enteros únicos en 0–6 y sin ciclos en `after_rule_id` (recorrer `afterRule` con set de visitados y tope 10, lanzar `ValidationException`); `scopeActiveForWeekday(Builder $query, int $weekday)` usa `where('active', true)->whereJsonContains('weekdays', $weekday)`.

Factory: `user_id => User::factory()`, `title => fake()->sentence(3)`, `kind => 'obligation'`, `weekdays => [fake()->numberBetween(0, 6)]`, resto defaults.

- [ ] **Step 4: Correr el test y verificar que pasa**

Mismo comando. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add database/migrations/2026_11_19_120000_create_plan_rules_table.php app/Models/PlanRule.php database/factories/PlanRuleFactory.php tests/Feature/Today/PlanRuleTest.php
git commit -m "feat(today): add plan rules schema and model"
```

---

### Task 2: Columnas de planeo en `day_items` y fin del tope de 3

**Files:**
- Create: `database/migrations/2026_11_19_120001_add_planning_fields_to_day_items.php`
- Modify: `app/Models/DayItem.php`
- Modify: `app/Models/Day.php`
- Modify: `database/factories/DayItemFactory.php`
- Modify: `database/factories/DayFactory.php`
- Modify: `tests/Feature/Today/InvariantsTest.php`
- Test: `tests/Feature/Today/DayItemModelTest.php`

**Interfaces:**
- Produces: `DayItem::KINDS`, casts `duration_min => int`, `progress_awarded => int`, relaciones `rule()`, `mediaEntry()`, `afterItem()`, `children()`. `Day::items()` ordena por `position, id`; `Day::visibleItems()` deja de existir.
- Consumes: `PlanRule` de Task 1.

- [ ] **Step 1: Escribir el test que falla**

```php
// tests/Feature/Today/DayItemModelTest.php
use App\Models\Day;
use App\Models\DayItem;
use App\Models\PlanRule;
use App\Models\User;

test('un dia acepta mas de tres items', function () {
    $day = Day::factory()->create();
    foreach (range(1, 10) as $i) {
        DayItem::create(['day_id' => $day->id, 'title' => "T{$i}", 'position' => $i, 'state' => 'pending']);
    }
    expect($day->items()->count())->toBe(10);
});

test('no se duplica una ocurrencia de la misma regla en el dia', function () {
    $day = Day::factory()->create();
    $rule = PlanRule::factory()->create(['user_id' => $day->user_id]);
    DayItem::create(['day_id' => $day->id, 'rule_id' => $rule->id, 'title' => 'A', 'position' => 1]);

    expect(fn () => DayItem::create(['day_id' => $day->id, 'rule_id' => $rule->id, 'title' => 'A', 'position' => 2]))
        ->toThrow(Illuminate\Database\QueryException::class);
});

test('released sigue visible en items', function () {
    $day = Day::factory()->create();
    DayItem::create(['day_id' => $day->id, 'title' => 'Salteada', 'position' => 1, 'state' => 'released']);
    expect($day->items()->pluck('title')->all())->toBe(['Salteada']);
});
```

- [ ] **Step 2: Correr y verificar que falla**

`... --filter=DayItemModelTest` → FAIL (el 4.º ítem lanza y `items()` no existe como se espera).

- [ ] **Step 3: Implementar**

Migración: agregar `kind` (`string(20)->default('obligation')`), `rule_id` (FK `plan_rules` nullOnDelete), `after_item_id` (FK `day_items` nullOnDelete), `start_time` time nullable, `duration_min` unsignedSmallInteger nullable, `media_entry_id` (FK `media_entries` nullOnDelete), `progress_awarded` unsignedSmallInteger default 0; índice simple en `after_item_id`; `DB::statement('DROP INDEX IF EXISTS day_items_day_position_visible')`; `DB::statement('CREATE UNIQUE INDEX day_items_day_rule_unique ON day_items (day_id, rule_id) WHERE rule_id IS NOT NULL')`. `down()` invierte todo y recrea el índice parcial viejo.

`DayItem`: agregar `KINDS`, columnas nuevas al `$fillable`, casts nuevos, relaciones; en `booted()` conservar validación de `state` y `anchor`, agregar `kind ∈ KINDS`, y **eliminar** el bloque de `position` 1–3 y el conteo de 3 visibles.

`Day`: quitar `pick_type` del `$fillable`; `items()` ordena `position, id`; eliminar `visibleItems()`. `DayFactory`: quitar `pick_type`. `DayItemFactory`: `position => 0`, `kind => 'obligation'`.

`InvariantsTest`: borrar los tests `no se puede crear un cuarto day_item` y `released libera slot y no aparece en visibles`; en el test de columnas reemplazar `'blocks'` por `'plan_rules'` cuando Task 3 borre `blocks` (dejar ambas por ahora).

- [ ] **Step 4: Correr los tests afectados**

`... --filter='DayItemModelTest|InvariantsTest'` → PASS.

- [ ] **Step 5: Commit**

```bash
git add database/migrations/2026_11_19_120001_add_planning_fields_to_day_items.php app/Models/DayItem.php app/Models/Day.php database/factories/DayItemFactory.php database/factories/DayFactory.php tests/Feature/Today/DayItemModelTest.php tests/Feature/Today/InvariantsTest.php
git commit -m "feat(today): allow unlimited day items with planning fields"
```

---

### Task 3: Migrar blocks a reglas y retirar el legado

**Files:**
- Create: `database/migrations/2026_11_19_120002_migrate_blocks_and_drop_legacy.php`
- Delete: `app/Models/Block.php`, `app/Http/Controllers/Today/BlockController.php`, `app/Http/Requests/Today/StoreBlockRequest.php`, `app/Http/Requests/Today/UpdateBlockRequest.php`, `database/factories/BlockFactory.php`
- Modify: `routes/web.php`
- Modify: `tests/Feature/Today/FlowTest.php`, `tests/Feature/Today/InvariantsTest.php`
- Test: `tests/Feature/Today/LegacySchemaTest.php`

**Interfaces:**
- Produces: tabla `blocks` inexistente, `days.pick_type` inexistente, cada block viejo convertido en `PlanRule`.

- [ ] **Step 1: Escribir el test que falla**

```php
// tests/Feature/Today/LegacySchemaTest.php
use Illuminate\Support\Facades\Schema;

test('blocks y pick_type ya no existen', function () {
    expect(Schema::hasTable('blocks'))->toBeFalse();
    expect(Schema::hasColumn('days', 'pick_type'))->toBeFalse();
    expect(Schema::hasTable('plan_rules'))->toBeTrue();
});
```

- [ ] **Step 2: Correr y verificar que falla**

`... --filter=LegacySchemaTest` → FAIL.

- [ ] **Step 3: Implementar**

Migración (en `up()`): `DB::table('blocks')->orderBy('id')->chunkById(100, fn ($rows) => ...)` creando `plan_rules` con `user_id`, `title = label`, `kind = 'obligation'`, `weekdays = json_encode([weekday])`, `start_time`, `duration_min`, `anchor = 'no_anchor'`, `position = 0`, `active`, timestamps; luego `Schema::dropIfExists('blocks')` y `Schema::table('days', fn ($t) => $t->dropColumn('pick_type'))`. `down()` recrea `blocks` vacía y re-agrega `pick_type` default `'pelicula'` (los datos no se reconstruyen; documentarlo en un comentario).

Borrar modelo/controlador/requests/factory y las rutas `today.blocks.*`. Ajustar `FlowTest` (quitar `Block::factory`, la aserción `block` y la aserción `pick`) e `InvariantsTest` (lista de tablas sin `blocks`, con `plan_rules`).

- [ ] **Step 4: Correr la suite de Today**

`... --filter=Today` — los tests de blocks deben pasar o quedar corregidos; no debe quedar ninguna referencia a `App\Models\Block` (`grep -rn "App\\\\Models\\\\Block\|Block::" app tests`).

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "refactor(today): migrate blocks into plan rules and drop legacy columns"
```

---

### Task 4: `PlanDayService` (ensure + preview)

**Files:**
- Create: `app/Services/Today/PlanDayService.php`
- Test: `tests/Feature/Today/PlanDayServiceTest.php`

**Interfaces:**
- Consumes: `PlanRule`, `Day`, `DayItem`.
- Produces: `public function ensure(User $user, string $date): Day` y `public function preview(User $user, string $date): array` (reglas mapeadas a `['rule_id','title','kind','anchor','after_rule_id','start_time','duration_min','position','task','media']`, sin escribir).

- [ ] **Step 1: Escribir los tests que fallan**

```php
// tests/Feature/Today/PlanDayServiceTest.php
use App\Models\Day;
use App\Models\DayItem;
use App\Models\PlanRule;
use App\Models\User;
use App\Services\Today\PlanDayService;

beforeEach(function () {
    $this->user = User::factory()->create(['timezone' => 'UTC']);
    $this->service = app(PlanDayService::class);
    $this->martes = '2026-11-24'; // martes
});

test('materializa solo las reglas del weekday', function () {
    PlanRule::factory()->create(['user_id' => $this->user->id, 'title' => 'Lavar', 'weekdays' => [2]]);
    PlanRule::factory()->create(['user_id' => $this->user->id, 'title' => 'Lunes', 'weekdays' => [1]]);

    $day = $this->service->ensure($this->user, $this->martes);
    expect($day->items->pluck('title')->all())->toBe(['Lavar']);
});

test('ensure es idempotente', function () {
    PlanRule::factory()->create(['user_id' => $this->user->id, 'weekdays' => [2], 'title' => 'Lavar']);

    $this->service->ensure($this->user, $this->martes);
    $this->service->ensure($this->user, $this->martes);

    expect(DayItem::count())->toBe(1);
});

test('una ocurrencia salteada no se regenera', function () {
    $rule = PlanRule::factory()->create(['user_id' => $this->user->id, 'weekdays' => [2], 'title' => 'Lavar']);
    $day = $this->service->ensure($this->user, $this->martes);
    $day->items()->where('rule_id', $rule->id)->update(['state' => 'released']);

    $this->service->ensure($this->user, $this->martes);
    expect(DayItem::count())->toBe(1);
});

test('una fecha futura no materializa', function () {
    PlanRule::factory()->create(['user_id' => $this->user->id, 'weekdays' => [2], 'title' => 'Lavar']);
    $this->travelTo('2026-11-23 12:00:00');

    $day = $this->service->ensure($this->user, $this->martes);
    expect($day->items()->count())->toBe(0);
});

test('resuelve la cadena regla a ocurrencia', function () {
    $a = PlanRule::factory()->create(['user_id' => $this->user->id, 'weekdays' => [2], 'title' => 'Cenar', 'position' => 1]);
    $b = PlanRule::factory()->create(['user_id' => $this->user->id, 'weekdays' => [2], 'title' => 'Zelda', 'position' => 2, 'after_rule_id' => $a->id]);

    $day = $this->service->ensure($this->user, $this->martes);
    $zelda = $day->items()->where('rule_id', $b->id)->first();

    expect($zelda->after_item_id)->toBe($day->items()->where('rule_id', $a->id)->value('id'));
    expect($zelda->anchor)->toBe('no_anchor');
});

test('si la regla destino no corre ese dia la ocurrencia nace sin cadena', function () {
    $a = PlanRule::factory()->create(['user_id' => $this->user->id, 'weekdays' => [1], 'title' => 'Lunes']);
    PlanRule::factory()->create(['user_id' => $this->user->id, 'weekdays' => [2], 'title' => 'Zelda', 'after_rule_id' => $a->id]);

    $day = $this->service->ensure($this->user, $this->martes);
    expect($day->items()->where('title', 'Zelda')->value('after_item_id'))->toBeNull();
});

test('preview no persiste ocurrencias', function () {
    PlanRule::factory()->create(['user_id' => $this->user->id, 'weekdays' => [2], 'title' => 'Lavar']);

    $preview = $this->service->preview($this->user, $this->martes);

    expect($preview['rules'][0])->toMatchArray(['title' => 'Lavar', 'rule_id' => PlanRule::first()->id]);
    expect(DayItem::count())->toBe(0);
});

test('usa la zona del usuario para decidir si es futuro', function () {
    $user = User::factory()->create(['timezone' => 'Pacific/Kiritimati']); // UTC+14
    PlanRule::factory()->create(['user_id' => $user->id, 'weekdays' => [2], 'title' => 'Lavar']);
    $this->travelTo('2026-11-23 23:00:00'); // en Kiritimati ya es 24

    $day = $this->service->ensure($user, '2026-11-24');
    expect($day->items()->count())->toBe(1);
});
```

- [ ] **Step 2: Correr y verificar que falla**

`... --filter=PlanDayServiceTest` → FAIL, clase inexistente.

- [ ] **Step 3: Implementar `PlanDayService`**

`ensure`: `firstOrCreate(['user_id','date'])`; si `date > now(tz)->toDateString()` no materializa; reglas `activeForWeekday($weekday)` orden `position, id`; crear ocurrencias faltantes con `firstOrCreate(['day_id','rule_id'], [...])`; segunda pasada resuelve `after_rule_id` contra el mapa `rule_id => item` (solo si el ítem aún no tiene `after_item_id`), forzando `anchor = 'no_anchor'` cuando hay cadena. Todo en `DB::transaction`. `preview` devuelve `['date' => $date, 'rules' => ...]` mapeando `task` como `['id','title']` y `media` como `['id','title','type','cover_url','progress_current','progress_total','progress_unit']`.

- [ ] **Step 4: Correr y verificar que pasa**

Mismo comando. Expected: PASS (8 tests).

- [ ] **Step 5: Commit**

```bash
git add app/Services/Today/PlanDayService.php tests/Feature/Today/PlanDayServiceTest.php
git commit -m "feat(today): materialize weekly plan rules into day items"
```

---

### Task 5: Endpoints de ítems del día

**Files:**
- Create: `app/Http/Controllers/Today/DayItemController.php`
- Create: `app/Http/Requests/Today/StoreDayItemRequest.php`
- Modify: `app/Http/Requests/Today/UpdateDayItemRequest.php`
- Create: `app/Services/Today/PlanItemService.php`
- Modify: `routes/web.php`
- Test: `tests/Feature/Today/DayItemActionsTest.php`

**Interfaces:**
- Consumes: `PlanDayService::ensure`, `DayItem`, `PlanRule`.
- Produces: `PlanItemService` con `applyToRule(DayItem $item, array $attributes): void`, `move(DayItem $item, string $direction): void`, `validateChain(Day $day, ?int $afterItemId, ?int $ignoreItemId = null): void` (lanza `ValidationException`). Rutas `today.items.store|update|destroy|skip|restore|move`.

- [ ] **Step 1: Escribir los tests que fallan**

```php
// tests/Feature/Today/DayItemActionsTest.php
use App\Models\Day;
use App\Models\DayItem;
use App\Models\PlanRule;
use App\Models\ProjectTask;
use App\Models\User;

beforeEach(function () {
    $this->user = User::factory()->create(['timezone' => 'UTC']);
    $this->actingAs($this->user);
    $this->day = Day::factory()->create(['user_id' => $this->user->id, 'date' => '2026-11-24']);
});

test('crea items sueltos en una fecha futura', function () {
    $this->post('/today/items', ['date' => '2026-11-25', 'kind' => 'obligation', 'title' => 'Comprar pan'])
        ->assertRedirect();

    expect(Day::whereDate('date', '2026-11-25')->first()->items()->pluck('title')->all())->toBe(['Comprar pan']);
});

test('kind task copia el titulo de la tarea', function () {
    $task = ProjectTask::factory()->create(['user_id' => $this->user->id, 'title' => 'Diseñar home']);

    $this->post('/today/items', ['date' => '2026-11-24', 'kind' => 'task', 'task_id' => $task->id])
        ->assertRedirect();

    expect($this->day->items()->first()->title)->toBe('Diseñar home');
});

test('rechaza cadena a un item de otro dia', function () {
    $otro = Day::factory()->create(['user_id' => $this->user->id, 'date' => '2026-11-20']);
    $ajeno = DayItem::factory()->create(['day_id' => $otro->id]);

    $this->post('/today/items', ['date' => '2026-11-24', 'kind' => 'obligation', 'title' => 'X', 'after_item_id' => $ajeno->id])
        ->assertSessionHasErrors('after_item_id');
});

test('rechaza ciclos', function () {
    $a = DayItem::factory()->create(['day_id' => $this->day->id, 'title' => 'A']);
    $b = DayItem::factory()->create(['day_id' => $this->day->id, 'title' => 'B', 'after_item_id' => $a->id]);

    $this->patch("/today/items/{$a->id}", ['after_item_id' => $b->id])
        ->assertSessionHasErrors('after_item_id');
});

test('editar una ocurrencia no toca la regla', function () {
    $rule = PlanRule::factory()->create(['user_id' => $this->user->id, 'title' => 'Lavar', 'weekdays' => [2]]);
    $item = DayItem::factory()->create(['day_id' => $this->day->id, 'rule_id' => $rule->id, 'title' => 'Lavar']);

    $this->patch("/today/items/{$item->id}", ['title' => 'Lavar ropa'])->assertRedirect();

    expect($item->fresh()->title)->toBe('Lavar ropa');
    expect($rule->fresh()->title)->toBe('Lavar');
});

test('apply_to_rule actualiza la regla', function () {
    $rule = PlanRule::factory()->create(['user_id' => $this->user->id, 'title' => 'Lavar', 'weekdays' => [2]]);
    $item = DayItem::factory()->create(['day_id' => $this->day->id, 'rule_id' => $rule->id, 'title' => 'Lavar']);

    $this->patch("/today/items/{$item->id}", ['title' => 'Lavar ropa', 'apply_to_rule' => true])->assertRedirect();

    expect($rule->fresh()->title)->toBe('Lavar ropa');
});

test('apply_to_rule falla si la cadena apunta a un suelto', function () {
    $rule = PlanRule::factory()->create(['user_id' => $this->user->id, 'weekdays' => [2]]);
    $item = DayItem::factory()->create(['day_id' => $this->day->id, 'rule_id' => $rule->id]);
    $suelto = DayItem::factory()->create(['day_id' => $this->day->id]);

    $this->patch("/today/items/{$item->id}", ['after_item_id' => $suelto->id, 'apply_to_rule' => true])
        ->assertSessionHasErrors('apply_to_rule');
});

test('skip y restore cambian el estado', function () {
    $item = DayItem::factory()->create(['day_id' => $this->day->id]);

    $this->post("/today/items/{$item->id}/skip")->assertRedirect();
    expect($item->fresh()->state)->toBe('released');

    $this->post("/today/items/{$item->id}/restore")->assertRedirect();
    expect($item->fresh()->state)->toBe('pending');
});

test('no se borra una ocurrencia de regla', function () {
    $rule = PlanRule::factory()->create(['user_id' => $this->user->id, 'weekdays' => [2]]);
    $item = DayItem::factory()->create(['day_id' => $this->day->id, 'rule_id' => $rule->id]);
    $suelto = DayItem::factory()->create(['day_id' => $this->day->id]);

    $this->delete("/today/items/{$item->id}")->assertStatus(422);
    $this->delete("/today/items/{$suelto->id}")->assertRedirect();
    expect(DayItem::find($suelto->id))->toBeNull();
});

test('move intercambia con el hermano del mismo grupo', function () {
    $a = DayItem::factory()->create(['day_id' => $this->day->id, 'anchor' => 'after_meal', 'position' => 0]);
    $b = DayItem::factory()->create(['day_id' => $this->day->id, 'anchor' => 'after_meal', 'position' => 1]);

    $this->patch("/today/items/{$b->id}/move", ['direction' => 'up'])->assertRedirect();

    expect($b->fresh()->position)->toBe(0);
    expect($a->fresh()->position)->toBe(1);
});
```

- [ ] **Step 2: Correr y verificar que falla**

`... --filter=DayItemActionsTest` → FAIL (rutas 404).

- [ ] **Step 3: Implementar**

`StoreDayItemRequest`: `date` required `date_format:Y-m-d`, `kind` in `DayItem::KINDS`, `title` required unless `kind=task`, `task_id` required_if task y del usuario, `media_entry_id` required_if media y del usuario, `anchor` nullable in ANCHORS, `after_item_id` nullable exists, `start_time` `date_format:H:i`, `duration_min` 1–1440, `position` min 0. `authorize()` true.

`UpdateDayItemRequest`: `state` sometimes in `pending,done`; `closing_note` sometimes nullable max 255; `title`, `anchor`, `after_item_id`, `start_time`, `duration_min`; `apply_to_rule` sometimes boolean. `authorize()` con `$this->route('item')?->day?->user_id === $this->user()->id`.

`PlanItemService`: `validateChain` (mismo día, no self, caminar `afterItem` con visitados y tope 10, lanzar `ValidationException::withMessages(['after_item_id' => ...])`); `applyToRule` (si `$item->rule_id` null → 422 `apply_to_rule`; si `after_item_id` presente y su `rule_id` null → 422; mapear `after_item_id` a `after_rule_id`; actualizar la regla con title/anchor/start_time/duration_min/after_rule_id); `move` (hermano = mismo `day_id`, `after_item_id` igual, y mismo `anchor` si es de primer nivel; swap de `position`).

`DayItemController`: `store` crea en el `Day` de la fecha (task copia título, media copia título de la obra, cadena se valida), `update` delega, `destroy` 422 si `rule_id`, `skip`/`restore`, `move`. 403 si el día no es del usuario.

Rutas (grupo `today`): `POST items`, `PATCH items/{item}`, `DELETE items/{item}`, `POST items/{item}/skip`, `POST items/{item}/restore`, `PATCH items/{item}/move` con nombres `today.items.*`. En `TodayController` borrar `update()` y `release()` junto con sus rutas (`today.items.update`, `today.items.release`), que quedan servidas por el controlador nuevo.

- [ ] **Step 4: Correr y verificar que pasa**

`... --filter=DayItemActionsTest` → PASS.

- [ ] **Step 5: Commit**

```bash
git add app/Http/Controllers/Today/DayItemController.php app/Http/Requests/Today/StoreDayItemRequest.php app/Http/Requests/Today/UpdateDayItemRequest.php app/Services/Today/PlanItemService.php routes/web.php tests/Feature/Today/DayItemActionsTest.php
git commit -m "feat(today): item actions for the day sequence"
```

---

### Task 6: Progreso de media de un toque y selector de obras

**Files:**
- Create: `app/Http/Controllers/Today/PlanMediaController.php`
- Modify: `app/Services/Today/PlanItemService.php`
- Modify: `app/Http/Controllers/Today/DayItemController.php`
- Modify: `routes/web.php`
- Test: `tests/Feature/Today/PlanMediaTest.php`

**Interfaces:**
- Consumes: `MediaEntryService::setProgress(MediaEntry $entry, int $current): MediaEntry`, `ProgressUnit`.
- Produces: `PlanItemService::awardMediaProgress(DayItem $item): void`; ruta `GET /today/media` (nombre `today.media`) que devuelve hasta 20 obras del usuario.

- [ ] **Step 1: Escribir los tests que fallan**

```php
// tests/Feature/Today/PlanMediaTest.php
use App\Media\Enums\MediaStatus;
use App\Media\Enums\ProgressUnit;
use App\Models\Day;
use App\Models\DayItem;
use App\Models\MediaEntry;
use App\Models\User;

beforeEach(function () {
    $this->user = User::factory()->create(['timezone' => 'UTC']);
    $this->actingAs($this->user);
    $this->day = Day::factory()->create(['user_id' => $this->user->id, 'date' => '2026-11-24']);
});

function mediaItem(Day $day, User $user, array $entry = [], array $item = []): DayItem
{
    $media = MediaEntry::factory()->create([
        'user_id' => $user->id, 'type' => 'game', 'progress_unit' => ProgressUnit::Hours,
        'progress_current' => 10, 'progress_total' => 50, ...$entry,
    ]);

    return DayItem::factory()->create([
        'day_id' => $day->id, 'kind' => 'media', 'media_entry_id' => $media->id,
        'duration_min' => 120, ...$item,
    ]);
}

test('marcar hecho suma las horas planeadas', function () {
    $item = mediaItem($this->day, $this->user);

    $this->patch("/today/items/{$item->id}", ['state' => 'done'])->assertRedirect();

    expect($item->mediaEntry->fresh()->progress_current)->toBe(12);
    expect($item->mediaEntry->fresh()->status)->toBe(MediaStatus::InProgress);
    expect($item->fresh()->progress_awarded)->toBe(2);
});

test('respeta el total y completa la obra', function () {
    $item = mediaItem($this->day, $this->user, ['progress_current' => 49, 'progress_total' => 50]);

    $this->patch("/today/items/{$item->id}", ['state' => 'done']);

    expect($item->mediaEntry->fresh()->progress_current)->toBe(50);
    expect($item->mediaEntry->fresh()->status)->toBe(MediaStatus::Completed);
});

test('desmarcar no resta ni vuelve a sumar', function () {
    $item = mediaItem($this->day, $this->user);

    $this->patch("/today/items/{$item->id}", ['state' => 'done']);
    $this->patch("/today/items/{$item->id}", ['state' => 'pending']);
    $this->patch("/today/items/{$item->id}", ['state' => 'done']);

    expect($item->mediaEntry->fresh()->progress_current)->toBe(12);
});

test('sin duracion no toca el progreso', function () {
    $item = mediaItem($this->day, $this->user, [], ['duration_min' => null]);

    $this->patch("/today/items/{$item->id}", ['state' => 'done']);

    expect($item->mediaEntry->fresh()->progress_current)->toBe(10);
});

test('una unidad que no es horas suma uno', function () {
    $item = mediaItem($this->day, $this->user, ['type' => 'book', 'progress_unit' => ProgressUnit::Pages, 'progress_current' => 40, 'progress_total' => 300]);

    $this->patch("/today/items/{$item->id}", ['state' => 'done']);

    expect($item->mediaEntry->fresh()->progress_current)->toBe(41);
});

test('sin obra vinculada no falla', function () {
    $item = DayItem::factory()->create(['day_id' => $this->day->id, 'kind' => 'media', 'media_entry_id' => null]);

    $this->patch("/today/items/{$item->id}", ['state' => 'done'])->assertRedirect();
    expect($item->fresh()->state)->toBe('done');
});

test('el selector devuelve solo obras del usuario', function () {
    MediaEntry::factory()->create(['user_id' => $this->user->id, 'title' => 'Zelda']);
    MediaEntry::factory()->create(['user_id' => User::factory()->create()->id, 'title' => 'Ajena']);

    $this->getJson('/today/media?q=zel')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.title', 'Zelda');
});
```

- [ ] **Step 2: Correr y verificar que falla**

`... --filter=PlanMediaTest` → FAIL.

- [ ] **Step 3: Implementar**

`PlanItemService::awardMediaProgress`: si `state !== done` o `kind !== media` o sin obra o `progress_awarded > 0` → return. Delta según spec (`hours` ⇒ `duration_min` null ? 0 : max(1, round/60); resto ⇒ 1). `setProgress(entry, current + delta)` y `update(['progress_awarded' => $delta])`.

`DayItemController@update`: luego de guardar el ítem, si `state = done` llamar `awardMediaProgress`; no tocar nada al volver a `pending`.

`PlanMediaController@index`: `MediaEntry::forUser($user)->when(q, title ilike escaped)->latest('updated_at')->limit(20)->get()`, respuesta `['data' => [ id, title, type, cover_url, progress_current, progress_total, progress_unit ]]`. Ruta `GET today/media` → `today.media`.

- [ ] **Step 4: Correr y verificar que pasa**

`... --filter=PlanMediaTest` → PASS.

- [ ] **Step 5: Commit**

```bash
git add app/Http/Controllers/Today/PlanMediaController.php app/Services/Today/PlanItemService.php app/Http/Controllers/Today/DayItemController.php routes/web.php tests/Feature/Today/PlanMediaTest.php
git commit -m "feat(today): one-tap media progress from the day plan"
```

---

### Task 7: Payload del día (sin pick) y materialización en el dashboard

**Files:**
- Modify: `app/Http/Controllers/Today/TodayController.php`
- Modify: `tests/Feature/Today/FlowTest.php`
- Test: `tests/Feature/Today/TodayPayloadTest.php`

**Interfaces:**
- Consumes: `PlanDayService::ensure`.
- Produces: prop `day` con `['id','date','items' => [['id','title','kind','anchor','position','state','closing_note','done_at','rule_id','after_item_id','start_time','duration_min','progress_awarded','task','project','media']]]`. Sin props `pick` ni `pickTypes`; sin `POST /today/pick-type`.

- [ ] **Step 1: Escribir el test que falla**

```php
// tests/Feature/Today/TodayPayloadTest.php
use App\Models\Day;
use App\Models\DayItem;
use App\Models\PlanRule;
use App\Models\User;

test('el dashboard materializa reglas y devuelve todos los items', function () {
    $user = User::factory()->create(['timezone' => 'UTC']);
    $this->actingAs($user);
    $this->travelTo('2026-11-24 12:00:00');

    PlanRule::factory()->create(['user_id' => $user->id, 'title' => 'Lavar', 'weekdays' => [2]]);
    $day = Day::factory()->create(['user_id' => $user->id, 'date' => '2026-11-24']);
    DayItem::factory()->create(['day_id' => $day->id, 'title' => 'Salteada', 'state' => 'released']);

    $props = $this->get(route('dashboard'))->assertOk()->viewData('page')['props'];
    $titles = collect($props['day']['items'])->pluck('title')->all();

    expect($titles)->toHaveCount(2);
    expect($titles)->toContain('Salteada', 'Lavar');
    expect($props)->not->toHaveKey('pick');
    expect($props)->not->toHaveKey('pickTypes');
});

test('pick-type ya no existe', function () {
    $this->actingAs(User::factory()->create());
    $this->post('/today/pick-type', ['type' => 'pelicula'])->assertStatus(404);
});
```

- [ ] **Step 2: Correr y verificar que falla**

`... --filter=TodayPayloadTest` → FAIL.

- [ ] **Step 3: Implementar**

`TodayController@index`: `$date = now($timezone)->toDateString()`; `$day = $service->ensure($user, $date)->load([...])`; payload con todos los ítems (incluido `released`) ordenados por `position, id`; `task`/`project`/`media` eager; eliminar `$pick`, `$pickTypes`, `pickType()`, `pickTypes()`, el uso de `QueueItem`/`DailyPickService` y de `Block`. Conservar `routine` y los props del dashboard. Quitar `public $pick` de la ruta? Solo el endpoint: borrar `Route::post('pick-type', ...)`.

`FlowTest`: quitar aserciones de `block` y `pick`; ajustar el payload esperado.

- [ ] **Step 4: Correr y verificar que pasa**

`... --filter='TodayPayloadTest|FlowTest'` → PASS.

- [ ] **Step 5: Commit**

```bash
git add app/Http/Controllers/Today/TodayController.php routes/web.php tests/Feature/Today/TodayPayloadTest.php tests/Feature/Today/FlowTest.php
git commit -m "feat(today): day payload with full sequence and no media pick"
```

---

### Task 8: UI del día (secuencia, alta/edición y media)

**Files:**
- Create: `resources/js/components/today/DaySequence.tsx`
- Create: `resources/js/components/today/DayItemDialog.tsx`
- Modify: `resources/js/components/today/DayItemRow.tsx`
- Modify: `resources/js/components/today/TodayPanel.tsx`
- Modify: `resources/js/pages/fitness/dashboard.tsx`
- Modify: `resources/js/types/today.ts`
- Delete: `resources/js/components/today/MediaLine.tsx`

**Interfaces:**
- Consumes: payload de Task 7, `GET /today/media` de Task 6, endpoints `today.items.*` de Task 5.
- Produces: `PlanItem` en `@/types/today`:
  `{ id: number; title: string; kind: 'obligation'|'task'|'media'; anchor: string; position: number; state: 'pending'|'done'|'released'; closing_note: string|null; rule_id: number|null; after_item_id: number|null; start_time: string|null; duration_min: number|null; task: { id: number; title: string }|null; project: ProjectBrief|null; media: { id: number; title: string; type: string; cover_url: string|null; progress_unit: string|null }|null }`.

- [ ] **Step 1: Tipos y `DaySequence`**

Agregar `PlanItem` a `types/today.ts`. `DaySequence` agrupa de primer nivel por `anchor` en el orden `wake_up, after_meal, after_gym, after_shower, before_sleep, no_anchor`, con los títulos de `ANCHOR_LABELS`; los hijos se buscan por `after_item_id` y se renderizan recursivamente indentados. Los grupos vacíos no se muestran; todo el día vacío muestra el estado vacío con "+ Obligación".

- [ ] **Step 2: `DayItemRow`**

Props: `{ item: PlanItem; depth: number; onDone: () => void; onSkip: () => void; onRestore: () => void; onEdit: () => void; onDelete: () => void; onMove: (direction: 'up'|'down') => void }`. Checkbox de 44 px; título tachado si `done`; `released` en gris con "Saltear" reemplazado por "Restaurar" y sin checkbox activo; badge de proyecto, cover mini si `media`, hora si `start_time`, duración si `duration_min`; "Editar", "Saltear"/"Restaurar" y "Eliminar" solo si `rule_id === null`; nota de cierre al completar (conservar el flujo actual de nota).

- [ ] **Step 3: `DayItemDialog`**

Diálogo con `kind` (Tarea / Obligación / Media), búsqueda de tarea contra `/today/week/search?q=`, búsqueda de obra contra `/today/media?q=` (muestra título + cover + progreso), título libre para obligación, `anchor` en un `Select` (o "Después de…" con otro ítem del día en otro `Select`), hora, duración en minutos y, en edición con `rule_id`, checkbox "Aplicar a todos los {día}". Enviar por `fetch` a `POST /today/items` o `PATCH /today/items/{id}` y luego `router.reload({ only: ['day'] })`.

- [ ] **Step 4: `TodayPanel` y `dashboard.tsx`**

`TodayPanel` recibe `date`, `day`, `routine`; renderiza `DaySequence` y la barra "+ Tarea / + Obligación / + Media"; elimina `MediaLine`, `pick`, `pickTypes`, `block`. `dashboard.tsx` quita los props `pick`/`pickTypes` y `block` y los pasa al panel. Borrar `MediaLine.tsx`.

- [ ] **Step 5: Verificar tipos y build**

`docker run --rm -v "$PWD":/var/www/megalomaniac -w /var/www/megalomaniac megalomaniac-build npm run types` → sin errores.
`... npm run build` → build OK.

- [ ] **Step 6: Commit**

```bash
git add resources/js/components/today resources/js/pages/fitness/dashboard.tsx resources/js/types/today.ts
git commit -m "feat(today): day sequence UI with chains and media items"
```

---

### Task 9: Semana como patrón + preview de mañana (backend)

**Files:**
- Create: `app/Http/Controllers/Today/PlanRuleController.php`
- Create: `app/Http/Requests/Today/StorePlanRuleRequest.php`
- Create: `app/Http/Requests/Today/UpdatePlanRuleRequest.php`
- Modify: `app/Http/Controllers/Today/WeekController.php`
- Modify: `app/Http/Controllers/Today/TomorrowController.php`
- Delete: `app/Http/Requests/Today/StoreTomorrowRequest.php`
- Modify: `routes/web.php`
- Test: `tests/Feature/Today/PlanRuleActionsTest.php`, `tests/Feature/Today/TomorrowPreviewTest.php`

**Interfaces:**
- Consumes: `PlanRule`, `PlanDayService::preview`, `DayItemController` semantics.
- Produces: prop `weekdays` = 7 entradas `['weekday' => int, 'label' => string, 'rules' => array]`, prop `rules` plana (misma forma que cada regla: `id,title,kind,weekdays,anchor,after_rule_id,start_time,duration_min,position,active,task,media`), prop `preview` en `/today/tomorrow` = `['date','rules']`; rutas `today.week.rules.store|update|destroy|toggle`.

- [ ] **Step 1: Tests que fallan**

```php
// tests/Feature/Today/PlanRuleActionsTest.php
use App\Models\PlanRule;
use App\Models\User;

beforeEach(function () {
    $this->user = User::factory()->create(['timezone' => 'UTC']);
    $this->actingAs($this->user);
});

test('crea una regla con varios dias', function () {
    $this->post('/today/week/rules', ['title' => 'Lavar', 'kind' => 'obligation', 'weekdays' => [2, 4], 'anchor' => 'after_meal'])
        ->assertRedirect();

    expect(PlanRule::first()->weekdays)->toBe([2, 4]);
});

test('rechaza weekdays vacio o fuera de rango', function () {
    $this->post('/today/week/rules', ['title' => 'X', 'kind' => 'obligation', 'weekdays' => []])->assertSessionHasErrors('weekdays');
    $this->post('/today/week/rules', ['title' => 'X', 'kind' => 'obligation', 'weekdays' => [9]])->assertSessionHasErrors('weekdays.0');
});

test('toggle y delete desactivan sin borrar', function () {
    $rule = PlanRule::factory()->create(['user_id' => $this->user->id, 'active' => true]);

    $this->post("/today/week/rules/{$rule->id}/toggle")->assertRedirect();
    expect($rule->fresh()->active)->toBeFalse();

    $this->delete("/today/week/rules/{$rule->id}")->assertRedirect();
    expect(PlanRule::find($rule->id))->not->toBeNull();
});

test('week agrupa las reglas en siete dias', function () {
    PlanRule::factory()->create(['user_id' => $this->user->id, 'weekdays' => [2], 'title' => 'Lavar']);

    $props = $this->get('/today/week')->assertOk()->viewData('page')['props'];

    expect($props['weekdays'])->toHaveCount(7);
    expect(collect($props['weekdays'])->firstWhere('weekday', 2)['rules'][0]['title'])->toBe('Lavar');
});
```

```php
// tests/Feature/Today/TomorrowPreviewTest.php
use App\Models\PlanRule;
use App\Models\User;

test('tomorrow previsualiza reglas sin persistir', function () {
    $user = User::factory()->create(['timezone' => 'UTC']);
    $this->actingAs($user);
    $this->travelTo('2026-11-23 12:00:00'); // lunes
    PlanRule::factory()->create(['user_id' => $user->id, 'weekdays' => [2], 'title' => 'Lavar']);

    $props = $this->get('/today/tomorrow?target=tomorrow')->assertOk()->viewData('page')['props'];

    expect($props['preview']['rules'][0]['title'])->toBe('Lavar');
    expect(DB::table('day_items')->count())->toBe(0);
});

test('el guardado masivo de tomorrow ya no existe', function () {
    $this->actingAs(User::factory()->create());
    $this->post('/today/tomorrow', [])->assertStatus(404);
});
```

- [ ] **Step 2: Correr y verificar que fallan**

`... --filter='PlanRuleActionsTest|TomorrowPreviewTest'` → FAIL.

- [ ] **Step 3: Implementar**

`StorePlanRuleRequest`: `title` required max 160, `kind` in KINDS, `weekdays` required array 1..7, `weekdays.*` distinct int 0..6, `task_id`/`media_entry_id` required según kind y del usuario, `anchor` in ANCHORS, `after_rule_id` nullable exists del usuario, `start_time` `date_format:H:i`, `duration_min` 1..1440, `position` min 0, `active` boolean. `UpdatePlanRuleRequest` igual con `sometimes`.

`PlanRuleController`: `store`, `update`, `destroy` (solo `active = false`), `toggle` (invierte `active`). Autorización 404 si `user_id` ajeno.

`WeekController@index`: agregar reglas del usuario (todas, incluidas inactivas) agrupadas en 7 entradas; quitar `blocks`. Conservar pool, candidates, filtros y búsqueda.

`TomorrowController@show`: `preview = $service->preview($user, $date)`; `day` solo si existe (sueltos); quitar `store()`; conservar `putToday` adaptado a los nuevos campos (sin tope, `rule_id` null, `progress_awarded` default).

Rutas: `POST week/rules`, `PATCH week/rules/{rule}`, `DELETE week/rules/{rule}`, `POST week/rules/{rule}/toggle`; borrar `POST tomorrow` y `StoreTomorrowRequest`.

- [ ] **Step 4: Correr y verificar que pasan**

`... --filter='PlanRuleActionsTest|TomorrowPreviewTest'` → PASS.

- [ ] **Step 5: Commit**

```bash
git add app/Http/Controllers/Today/PlanRuleController.php app/Http/Controllers/Today/WeekController.php app/Http/Controllers/Today/TomorrowController.php app/Http/Requests/Today/StorePlanRuleRequest.php app/Http/Requests/Today/UpdatePlanRuleRequest.php routes/web.php tests/Feature/Today/PlanRuleActionsTest.php tests/Feature/Today/TomorrowPreviewTest.php
git rm app/Http/Requests/Today/StoreTomorrowRequest.php
git commit -m "feat(today): weekly rule editor API and tomorrow preview"
```

---

### Task 10: UI de semana y de mañana

**Files:**
- Create: `resources/js/components/today/WeekPattern.tsx`
- Create: `resources/js/components/today/PlanRuleDialog.tsx`
- Create: `resources/js/components/today/RulePreviewList.tsx`
- Modify: `resources/js/pages/today/Week.tsx`
- Modify: `resources/js/pages/today/Tomorrow.tsx`

**Interfaces:**
- Consumes: props de Task 9 (`weekdays`, `rules`, `preview`), `PlanRuleDialog` usa `POST/PATCH /today/week/rules` y `toggle`.
- Produces: editor del patrón por día y vista de mañana sin selección múltiple.

- [ ] **Step 1: `WeekPattern`**

Siete secciones (Lunes a Domingo) con sus reglas ordenadas: título, badge de tipo, disparador (`ANCHOR_LABELS` o "después de X"), hora y duración; acciones Editar, Activar/Desactivar y Eliminar (desactivar, con confirmación). Botón "+ Regla" por día que abre `PlanRuleDialog` con ese weekday precargado. Las reglas inactivas se muestran en gris.

- [ ] **Step 2: `PlanRuleDialog`**

Formulario: título, tipo (Tarea/Obligación/Media), selector de tarea o de obra, días de la semana como chips multi-selección ("Repetir también en…" = los mismos chips), disparador (momento u otra regla), hora, duración. En edición envía `PATCH`; en alta `POST`. Al guardar `router.reload({ only: ['weekdays', 'rules'] })`.

- [ ] **Step 3: `Week.tsx`**

Arriba `WeekPattern`; debajo se conserva la bandeja: `TaskFilterBar`, pool `in_week`, buscador de candidatas y `POST /today/week` para agregar al pool, más un botón "Agregar a un día" que abre `DayItemDialog` con `kind=task` y la fecha elegida (reutiliza el diálogo de Task 8). Quitar por completo la sección y el formulario de blocks.

- [ ] **Step 4: `Tomorrow.tsx`**

Recibe `fecha`, `target`, `preview`, `dia`, `pool`, `pendientesAyer`, filtros. Renderiza `RulePreviewList` (reglas del weekday en gris, sin checkbox) y la lista de sueltos existentes con `DaySequence` (o una lista simple). Alta con `DayItemDialog` apuntando a la fecha del día mostrado. Sin selección de 3 ni botón "Guardar"; se elimina el guardado masivo y el estado `sel`.

- [ ] **Step 5: Verificar tipos y build**

`... megalomaniac-build npm run types` y `... npm run build` → OK.

- [ ] **Step 6: Commit**

```bash
git add resources/js/components/today resources/js/pages/today/Week.tsx resources/js/pages/today/Tomorrow.tsx
git commit -m "feat(today): week pattern editor and tomorrow preview UI"
```

---

### Task 11: Limpieza final, suite completa y pint

**Files:**
- Modify: los tests de `tests/Feature/Today/` que sigan rojos
- Modify: `tests/Feature/DashboardTest.php` si referencia props viejos

- [ ] **Step 1: Correr toda la suite**

`docker run --rm -v "$PWD":/var/www/megalomaniac -w /var/www/megalomaniac megalomaniac-prod php artisan test --compact`
Expected: verde. Corregir cualquier test que dependa de `Block`, `pick`, `pickTypes`, `visibleItems`, `pick_type`, `POST /today/tomorrow` o del tope de 3.

- [ ] **Step 2: Buscar restos del legado**

`grep -rn "Block\|pick_type\|pickType\|MediaLine\|visibleItems" app resources/js tests routes` → solo referencias legítimas (p. ej. `queue_items` intacto). Borrar lo que quede.

- [ ] **Step 3: Pint**

`docker run --rm -v "$PWD":/var/www/megalomaniac -w /var/www/megalomaniac megalomaniac-prod php vendor/bin/pint --dirty --format agent`

- [ ] **Step 4: Verificar frontend**

`... megalomaniac-build npm run types` y `... npm run build` → OK.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "chore(today): finish day and week planning rework"
```

---

## Resumen de rutas finales

| Método | URI | Nombre | Acción |
|---|---|---|---|
| GET | `/today` y `/dashboard` | `today.index`, `dashboard` | Día materializado |
| GET | `/today/tomorrow` | `today.tomorrow` | Preview + sueltos |
| POST | `/today/items` | `today.items.store` | Alta de ítem |
| PATCH | `/today/items/{item}` | `today.items.update` | Edición de ocurrencia/suelto |
| DELETE | `/today/items/{item}` | `today.items.destroy` | Borra suelto |
| POST | `/today/items/{item}/skip` | `today.items.skip` | Saltear |
| POST | `/today/items/{item}/restore` | `today.items.restore` | Restaurar |
| PATCH | `/today/items/{item}/move` | `today.items.move` | Subir/bajar |
| GET | `/today/media` | `today.media` | Selector de obras |
| GET | `/today/week` | `today.week` | Patrón + bandeja |
| POST | `/today/week/rules` | `today.week.rules.store` | Alta de regla |
| PATCH | `/today/week/rules/{rule}` | `today.week.rules.update` | Edición de regla |
| DELETE | `/today/week/rules/{rule}` | `today.week.rules.destroy` | Desactivar regla |
| POST | `/today/week/rules/{rule}/toggle` | `today.week.rules.toggle` | Activar/desactivar |
| POST | `/today/tomorrow/{item}/put-today` | `today.tomorrow.put-today` | Traer pendiente |

Fuera: `POST /today/tomorrow`, `/today/blocks*`, `/today/pick-type`, `POST /today/pick-type`.
