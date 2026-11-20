<?php

use App\Models\Day;
use App\Models\DayItem;
use App\Models\PlanRule;
use App\Models\ProjectTask;
use App\Models\User;

beforeEach(function () {
    $this->user = User::factory()->create(['timezone' => 'UTC']);
    $this->actingAs($this->user);
    $this->day = Day::factory()->create(['user_id' => $this->user->id, 'date' => '2026-11-24']);
    $this->ajenoItem = function (): DayItem {
        $otroUser = User::factory()->create(['timezone' => 'UTC']);
        $diaAjeno = Day::factory()->create(['user_id' => $otroUser->id, 'date' => '2026-11-24']);

        return DayItem::factory()->create(['day_id' => $diaAjeno->id, 'anchor' => 'no_anchor']);
    };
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

test('apply_to_rule rechaza un titulo de mas de 160 caracteres', function () {
    $rule = PlanRule::factory()->create(['user_id' => $this->user->id, 'title' => 'Lavar', 'weekdays' => [2]]);
    $item = DayItem::factory()->create([
        'day_id' => $this->day->id,
        'rule_id' => $rule->id,
        'title' => str_repeat('a', 200),
    ]);

    $this->patch("/today/items/{$item->id}", ['title' => str_repeat('b', 200), 'apply_to_rule' => true])
        ->assertSessionHasErrors('apply_to_rule');

    expect($rule->fresh()->title)->toBe('Lavar');
});

test('no se puede agregar una tarea archivada o hecha', function () {
    $archivada = ProjectTask::factory()->create(['user_id' => $this->user->id, 'archived_at' => now()]);
    $hecha = ProjectTask::factory()->create(['user_id' => $this->user->id, 'is_done' => true]);

    $this->post('/today/items', ['date' => '2026-11-24', 'kind' => 'task', 'task_id' => $archivada->id])
        ->assertSessionHasErrors('task_id');
    $this->post('/today/items', ['date' => '2026-11-24', 'kind' => 'task', 'task_id' => $hecha->id])
        ->assertSessionHasErrors('task_id');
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

test('skip y restore limpian done_at', function () {
    $item = DayItem::factory()->create([
        'day_id' => $this->day->id,
        'state' => 'done',
        'done_at' => now(),
    ]);

    $this->post("/today/items/{$item->id}/skip")->assertRedirect();
    expect($item->fresh()->done_at)->toBeNull();

    $item->update(['state' => 'done', 'done_at' => now()]);
    $this->post("/today/items/{$item->id}/restore")->assertRedirect();
    expect($item->fresh()->done_at)->toBeNull();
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

test('move desempata posiciones iguales al reindexar el grupo', function () {
    $a = DayItem::factory()->create(['day_id' => $this->day->id, 'anchor' => 'after_meal', 'position' => 0]);
    $b = DayItem::factory()->create(['day_id' => $this->day->id, 'anchor' => 'after_meal', 'position' => 0]);

    $this->patch("/today/items/{$b->id}/move", ['direction' => 'up'])->assertRedirect();

    expect($b->fresh()->position)->toBe(0);
    expect($a->fresh()->position)->toBe(1);
    expect([$a->fresh()->position, $b->fresh()->position])->toEqualCanonicalizing([0, 1]);
});

test('apply_to_rule sin cadena en el payload preserva el after_rule_id de la regla', function () {
    $a = PlanRule::factory()->create(['user_id' => $this->user->id, 'title' => 'Cenar', 'weekdays' => [2]]);
    $b = PlanRule::factory()->create(['user_id' => $this->user->id, 'title' => 'Zelda', 'weekdays' => [2], 'after_rule_id' => $a->id]);
    $item = DayItem::factory()->create(['day_id' => $this->day->id, 'rule_id' => $b->id, 'after_item_id' => null]);

    $this->patch("/today/items/{$item->id}", ['title' => 'Zelda 2', 'apply_to_rule' => true])->assertRedirect();

    expect($b->fresh()->after_rule_id)->toBe($a->id);
    expect($b->fresh()->title)->toBe('Zelda 2');
});

test('apply_to_rule no falla si la ocurrencia está encadenada a un suelto y no se toca la cadena', function () {
    $rule = PlanRule::factory()->create(['user_id' => $this->user->id, 'title' => 'Lavar', 'weekdays' => [2]]);
    $suelto = DayItem::factory()->create(['day_id' => $this->day->id]);
    $item = DayItem::factory()->create(['day_id' => $this->day->id, 'rule_id' => $rule->id, 'after_item_id' => $suelto->id]);

    $this->patch("/today/items/{$item->id}", ['title' => 'Lavar ropa', 'apply_to_rule' => true])
        ->assertRedirect()
        ->assertSessionHasNoErrors();

    expect($rule->fresh()->title)->toBe('Lavar ropa');
    expect($item->fresh()->after_item_id)->toBe($suelto->id);
});

test('un item ya encadenado conserva no_anchor al editar el ancla', function () {
    $target = DayItem::factory()->create(['day_id' => $this->day->id]);
    $item = DayItem::factory()->create(['day_id' => $this->day->id, 'after_item_id' => $target->id, 'anchor' => 'no_anchor']);

    $this->patch("/today/items/{$item->id}", ['anchor' => 'after_meal'])->assertRedirect();

    expect($item->fresh()->anchor)->toBe('no_anchor');
});

test('no se puede editar un item de otro usuario', function () {
    $ajeno = ($this->ajenoItem)();

    $this->patch("/today/items/{$ajeno->id}", ['title' => 'Hack'])->assertStatus(403);
});

test('no se puede borrar un item de otro usuario', function () {
    $ajeno = ($this->ajenoItem)();

    $this->delete("/today/items/{$ajeno->id}")->assertStatus(403);
    expect(DayItem::find($ajeno->id))->not->toBeNull();
});

test('no se puede saltear ni restaurar un item de otro usuario', function () {
    $ajeno = ($this->ajenoItem)();

    $this->post("/today/items/{$ajeno->id}/skip")->assertStatus(403);
    $this->post("/today/items/{$ajeno->id}/restore")->assertStatus(403);
});

test('no se puede mover un item de otro usuario', function () {
    $ajeno = ($this->ajenoItem)();

    $this->patch("/today/items/{$ajeno->id}/move", ['direction' => 'up'])->assertStatus(403);
});

test('rechaza encadenar a un item de otro usuario', function () {
    $ajeno = ($this->ajenoItem)();
    $item = DayItem::factory()->create(['day_id' => $this->day->id]);

    $this->patch("/today/items/{$item->id}", ['after_item_id' => $ajeno->id])
        ->assertSessionHasErrors('after_item_id');
});

test('devuelve los errores de validación del alta en español', function () {
    $this->postJson('/today/items', ['date' => '2026-11-24', 'kind' => 'task'])
        ->assertStatus(422)
        ->assertJsonPath('errors.task_id.0', 'Elegí la tarea que querés programar.');

    $this->postJson('/today/items', ['date' => '2026-11-24', 'kind' => 'obligation'])
        ->assertStatus(422)
        ->assertJsonPath('errors.title.0', 'La obligación necesita un título.');
});
