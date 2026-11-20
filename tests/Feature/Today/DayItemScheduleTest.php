<?php

use App\Models\Day;
use App\Models\DayItem;
use App\Models\MediaEntry;
use App\Models\PlanRule;
use App\Models\ProjectTask;
use App\Models\User;
use App\Services\Today\PlanItemService;

beforeEach(function () {
    $this->user = User::factory()->create(['timezone' => 'UTC']);
    $this->actingAs($this->user);
    $this->day = Day::factory()->create(['user_id' => $this->user->id, 'date' => '2026-11-24']);
});

test('mueve un item suelto a otro día y crea el día destino', function () {
    $task = ProjectTask::factory()->create(['user_id' => $this->user->id, 'title' => 'Diseñar home']);
    $parent = DayItem::factory()->create(['day_id' => $this->day->id, 'anchor' => 'no_anchor']);
    $item = DayItem::factory()->create([
        'day_id' => $this->day->id,
        'after_item_id' => $parent->id,
        'anchor' => 'no_anchor',
        'kind' => 'task',
        'task_id' => $task->id,
    ]);

    $this->patchJson("/today/items/{$item->id}/schedule", [
        'date' => '2026-11-25',
        'anchor' => 'after_gym',
    ])
        ->assertOk()
        ->assertJson([
            'ok' => true,
            'item' => ['id' => $item->id, 'date' => '2026-11-25', 'anchor' => 'after_gym'],
        ])
        ->assertJsonPath('item.position', 0);

    $target = Day::query()
        ->where('user_id', $this->user->id)
        ->whereDate('date', '2026-11-25')
        ->first();

    expect($target)->not->toBeNull();

    $fresh = $item->fresh();

    expect($fresh->day_id)->toBe($target->id);
    expect($fresh->after_item_id)->toBeNull();
    expect($fresh->kind)->toBe('task');
    expect($fresh->task_id)->toBe($task->id);
    expect($fresh->anchor)->toBe('after_gym');
});

test('reutiliza el día destino si ya existe', function () {
    $target = Day::factory()->create(['user_id' => $this->user->id, 'date' => '2026-11-25']);
    $item = DayItem::factory()->create(['day_id' => $this->day->id, 'anchor' => 'wake_up']);

    $this->patchJson("/today/items/{$item->id}/schedule", [
        'date' => '2026-11-25',
        'anchor' => 'wake_up',
    ])->assertOk();

    expect($item->fresh()->day_id)->toBe($target->id);
    expect(Day::query()->where('user_id', $this->user->id)->whereDate('date', '2026-11-25')->count())->toBe(1);
});

test('conserva el vínculo con la obra al mover de día', function () {
    $media = MediaEntry::factory()->create(['user_id' => $this->user->id, 'title' => 'Dune']);
    $item = DayItem::factory()->create([
        'day_id' => $this->day->id,
        'kind' => 'media',
        'media_entry_id' => $media->id,
        'anchor' => 'wake_up',
    ]);

    $this->patchJson("/today/items/{$item->id}/schedule", [
        'date' => '2026-11-25',
        'anchor' => 'after_gym',
    ])->assertOk();

    $fresh = $item->fresh();

    expect($fresh->kind)->toBe('media');
    expect($fresh->media_entry_id)->toBe($media->id);
});

test('mover un padre con hijos suelta a los hijos en el día de origen', function () {
    $parent = DayItem::factory()->create(['day_id' => $this->day->id, 'anchor' => 'no_anchor', 'position' => 0]);
    $childA = DayItem::factory()->create([
        'day_id' => $this->day->id,
        'anchor' => 'no_anchor',
        'after_item_id' => $parent->id,
        'position' => 3,
    ]);
    $childB = DayItem::factory()->create([
        'day_id' => $this->day->id,
        'anchor' => 'no_anchor',
        'after_item_id' => $parent->id,
        'position' => 7,
    ]);

    $this->patchJson("/today/items/{$parent->id}/schedule", [
        'date' => '2026-11-25',
        'anchor' => 'no_anchor',
    ])->assertOk();

    $parent->refresh();
    $childA->refresh();
    $childB->refresh();

    expect($parent->day_id)->not->toBe($this->day->id);

    expect($childA->day_id)->toBe($this->day->id);
    expect($childA->after_item_id)->toBeNull();
    expect($childA->anchor)->toBe('no_anchor');
    expect($childA->position)->toBe(0);

    expect($childB->day_id)->toBe($this->day->id);
    expect($childB->after_item_id)->toBeNull();
    expect($childB->anchor)->toBe('no_anchor');
    expect($childB->position)->toBe(1);
});

test('al mover un padre de día reindexa el grupo de los hijos con sus hermanos', function () {
    $sibling = DayItem::factory()->create(['day_id' => $this->day->id, 'anchor' => 'no_anchor', 'position' => 0]);
    $parent = DayItem::factory()->create(['day_id' => $this->day->id, 'anchor' => 'no_anchor', 'position' => 1]);
    $childA = DayItem::factory()->create([
        'day_id' => $this->day->id,
        'anchor' => 'no_anchor',
        'after_item_id' => $parent->id,
        'position' => 2,
    ]);
    $childB = DayItem::factory()->create([
        'day_id' => $this->day->id,
        'anchor' => 'no_anchor',
        'after_item_id' => $parent->id,
        'position' => 3,
    ]);

    $this->patchJson("/today/items/{$parent->id}/schedule", [
        'date' => '2026-11-25',
        'anchor' => 'no_anchor',
    ])->assertOk();

    // Los hijos sueltos se suman al grupo raíz del día de origen en el orden en
    // que estaban: no quedan huecos ni posiciones repetidas.
    expect($sibling->fresh()->position)->toBe(0);
    expect($childA->fresh()->position)->toBe(1);
    expect($childA->fresh()->day_id)->toBe($this->day->id);
    expect($childA->fresh()->after_item_id)->toBeNull();
    expect($childB->fresh()->position)->toBe(2);
    expect($childB->fresh()->day_id)->toBe($this->day->id);
    expect($childB->fresh()->after_item_id)->toBeNull();
    expect($parent->fresh()->day_id)->not->toBe($this->day->id);
});

test('rechaza mover una ocurrencia de regla a otro día', function () {
    $rule = PlanRule::factory()->create(['user_id' => $this->user->id, 'weekdays' => [2], 'active' => true]);
    $item = DayItem::factory()->create([
        'day_id' => $this->day->id,
        'rule_id' => $rule->id,
        'anchor' => 'wake_up',
    ]);

    $this->patchJson("/today/items/{$item->id}/schedule", [
        'date' => '2026-11-25',
        'anchor' => 'wake_up',
    ])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['date' => PlanItemService::RULE_CROSS_DAY_MESSAGE]);

    expect($item->fresh()->day_id)->toBe($this->day->id);
    expect($item->fresh()->rule_id)->toBe($rule->id);
    expect(PlanRule::find($rule->id))->not->toBeNull();
    expect($rule->fresh()->active)->toBeTrue();
    expect(Day::query()->where('user_id', $this->user->id)->whereDate('date', '2026-11-25')->exists())->toBeFalse();
});

test('permite mover una ocurrencia dentro del mismo día y conserva la regla', function () {
    $rule = PlanRule::factory()->create(['user_id' => $this->user->id, 'weekdays' => [2]]);
    $item = DayItem::factory()->create([
        'day_id' => $this->day->id,
        'rule_id' => $rule->id,
        'anchor' => 'wake_up',
        'position' => 0,
    ]);

    $this->patchJson("/today/items/{$item->id}/schedule", [
        'date' => '2026-11-24',
        'anchor' => 'after_meal',
        'position' => 0,
    ])->assertOk();

    $fresh = $item->fresh();

    expect($fresh->rule_id)->toBe($rule->id);
    expect($fresh->anchor)->toBe('after_meal');
    expect($fresh->position)->toBe(0);
});

test('mover dentro del mismo día con la misma ancla conserva la cadena', function () {
    $parent = DayItem::factory()->create(['day_id' => $this->day->id, 'anchor' => 'no_anchor']);
    $item = DayItem::factory()->create([
        'day_id' => $this->day->id,
        'after_item_id' => $parent->id,
        'anchor' => 'no_anchor',
        'position' => 0,
    ]);

    $this->patchJson("/today/items/{$item->id}/schedule", [
        'date' => '2026-11-24',
        'anchor' => 'no_anchor',
    ])->assertOk();

    expect($item->fresh()->after_item_id)->toBe($parent->id);
});

test('mover dentro del mismo día a otra ancla corta la cadena', function () {
    $parent = DayItem::factory()->create(['day_id' => $this->day->id, 'anchor' => 'no_anchor']);
    $item = DayItem::factory()->create([
        'day_id' => $this->day->id,
        'after_item_id' => $parent->id,
        'anchor' => 'no_anchor',
    ]);

    $this->patchJson("/today/items/{$item->id}/schedule", [
        'date' => '2026-11-24',
        'anchor' => 'after_meal',
    ])->assertOk();

    expect($item->fresh()->after_item_id)->toBeNull();
    expect($item->fresh()->anchor)->toBe('after_meal');
});

test('insertar en la posición cero desplaza a los hermanos', function () {
    $a = DayItem::factory()->create(['day_id' => $this->day->id, 'anchor' => 'after_meal', 'position' => 0]);
    $b = DayItem::factory()->create(['day_id' => $this->day->id, 'anchor' => 'after_meal', 'position' => 1]);
    $moved = DayItem::factory()->create(['day_id' => $this->day->id, 'anchor' => 'wake_up', 'position' => 0]);

    $this->patchJson("/today/items/{$moved->id}/schedule", [
        'date' => '2026-11-24',
        'anchor' => 'after_meal',
        'position' => 0,
    ])->assertOk();

    expect($moved->fresh()->position)->toBe(0);
    expect($a->fresh()->position)->toBe(1);
    expect($b->fresh()->position)->toBe(2);
});

test('sin posición el item se agrega al final del grupo', function () {
    $a = DayItem::factory()->create(['day_id' => $this->day->id, 'anchor' => 'after_meal', 'position' => 0]);
    $b = DayItem::factory()->create(['day_id' => $this->day->id, 'anchor' => 'after_meal', 'position' => 1]);
    $moved = DayItem::factory()->create(['day_id' => $this->day->id, 'anchor' => 'wake_up', 'position' => 0]);

    $this->patchJson("/today/items/{$moved->id}/schedule", [
        'date' => '2026-11-24',
        'anchor' => 'after_meal',
    ])->assertOk();

    expect($a->fresh()->position)->toBe(0);
    expect($b->fresh()->position)->toBe(1);
    expect($moved->fresh()->position)->toBe(2);
});

test('al cambiar de día se reindexa el grupo de origen', function () {
    $a = DayItem::factory()->create(['day_id' => $this->day->id, 'anchor' => 'after_meal', 'position' => 0]);
    $moved = DayItem::factory()->create(['day_id' => $this->day->id, 'anchor' => 'after_meal', 'position' => 1]);
    $b = DayItem::factory()->create(['day_id' => $this->day->id, 'anchor' => 'after_meal', 'position' => 2]);

    $this->patchJson("/today/items/{$moved->id}/schedule", [
        'date' => '2026-11-25',
        'anchor' => 'after_meal',
    ])->assertOk();

    expect($a->fresh()->position)->toBe(0);
    expect($b->fresh()->position)->toBe(1);
});

test('al cambiar de ancla en el mismo día se reindexa el grupo de origen', function () {
    $a = DayItem::factory()->create(['day_id' => $this->day->id, 'anchor' => 'after_meal', 'position' => 0]);
    $moved = DayItem::factory()->create(['day_id' => $this->day->id, 'anchor' => 'after_meal', 'position' => 1]);
    $b = DayItem::factory()->create(['day_id' => $this->day->id, 'anchor' => 'after_meal', 'position' => 4]);

    $this->patchJson("/today/items/{$moved->id}/schedule", [
        'date' => '2026-11-24',
        'anchor' => 'wake_up',
    ])->assertOk();

    expect($a->fresh()->position)->toBe(0);
    expect($b->fresh()->position)->toBe(1);
    expect($moved->fresh()->position)->toBe(0);
});

test('una posición mayor que el grupo agrega al final', function () {
    $a = DayItem::factory()->create(['day_id' => $this->day->id, 'anchor' => 'after_meal', 'position' => 0]);
    $b = DayItem::factory()->create(['day_id' => $this->day->id, 'anchor' => 'after_meal', 'position' => 1]);
    $moved = DayItem::factory()->create(['day_id' => $this->day->id, 'anchor' => 'wake_up', 'position' => 0]);

    $this->patchJson("/today/items/{$moved->id}/schedule", [
        'date' => '2026-11-24',
        'anchor' => 'after_meal',
        'position' => 99,
    ])->assertOk();

    expect($a->fresh()->position)->toBe(0);
    expect($b->fresh()->position)->toBe(1);
    expect($moved->fresh()->position)->toBe(2);
});

test('no se puede mover un item de otro usuario', function () {
    $otro = User::factory()->create(['timezone' => 'UTC']);
    $diaAjeno = Day::factory()->create(['user_id' => $otro->id, 'date' => '2026-11-24']);
    $ajeno = DayItem::factory()->create(['day_id' => $diaAjeno->id, 'anchor' => 'no_anchor']);

    $this->patchJson("/today/items/{$ajeno->id}/schedule", [
        'date' => '2026-11-25',
        'anchor' => 'wake_up',
    ])->assertNotFound();

    // El 404 gana a la validación: no se revela la existencia del ítem ajeno.
    $this->patchJson("/today/items/{$ajeno->id}/schedule", [])->assertNotFound();

    expect($ajeno->fresh()->day_id)->toBe($diaAjeno->id);
});

test('un invitado no puede mover items', function () {
    $item = DayItem::factory()->create(['day_id' => $this->day->id]);

    auth()->logout();

    $this->patch("/today/items/{$item->id}/schedule", [
        'date' => '2026-11-25',
        'anchor' => 'wake_up',
    ])->assertRedirect('/login');
});

test('valida fecha ancla y posición', function () {
    $item = DayItem::factory()->create(['day_id' => $this->day->id]);

    $this->patchJson("/today/items/{$item->id}/schedule", ['anchor' => 'wake_up'])
        ->assertStatus(422)
        ->assertJsonValidationErrors('date');

    $this->patchJson("/today/items/{$item->id}/schedule", ['date' => '25/11/2026', 'anchor' => 'wake_up'])
        ->assertStatus(422)
        ->assertJsonValidationErrors('date');

    $this->patchJson("/today/items/{$item->id}/schedule", ['date' => '2026-11-25'])
        ->assertStatus(422)
        ->assertJsonValidationErrors('anchor');

    $this->patchJson("/today/items/{$item->id}/schedule", ['date' => '2026-11-25', 'anchor' => 'mediodia'])
        ->assertStatus(422)
        ->assertJsonValidationErrors('anchor');

    $this->patchJson("/today/items/{$item->id}/schedule", ['date' => '2026-11-25', 'anchor' => 'wake_up', 'position' => 'arriba'])
        ->assertStatus(422)
        ->assertJsonValidationErrors('position');

    $this->patchJson("/today/items/{$item->id}/schedule", ['date' => '2026-11-25', 'anchor' => 'wake_up', 'position' => -1])
        ->assertStatus(422)
        ->assertJsonValidationErrors('position');

    expect($item->fresh()->day_id)->toBe($this->day->id);
});

test('devuelve los errores de validación del schedule en español', function () {
    $item = DayItem::factory()->create(['day_id' => $this->day->id]);

    $this->patchJson("/today/items/{$item->id}/schedule", ['anchor' => 'wake_up'])
        ->assertStatus(422)
        ->assertJsonPath('errors.date.0', 'La fecha destino es obligatoria.');

    $this->patchJson("/today/items/{$item->id}/schedule", ['date' => '2026-11-25'])
        ->assertStatus(422)
        ->assertJsonPath('errors.anchor.0', 'El momento del día es obligatorio.');

    $this->patchJson("/today/items/{$item->id}/schedule", ['date' => '2026-11-25', 'anchor' => 'mediodia'])
        ->assertStatus(422)
        ->assertJsonPath('errors.anchor.0', 'El momento del día elegido no es válido.');

    $this->patchJson("/today/items/{$item->id}/schedule", ['date' => '2026-11-25', 'anchor' => 'wake_up', 'position' => -1])
        ->assertStatus(422)
        ->assertJsonPath('errors.position.0', 'La posición no puede ser negativa.');
});
