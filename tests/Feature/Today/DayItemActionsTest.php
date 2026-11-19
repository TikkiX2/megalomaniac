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
