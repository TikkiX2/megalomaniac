<?php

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

test('no toca reglas de otro usuario', function () {
    $ajena = PlanRule::factory()->create(['user_id' => User::factory()->create()->id]);

    $this->patch("/today/week/rules/{$ajena->id}", ['title' => 'Mía'])->assertNotFound();
    $this->post("/today/week/rules/{$ajena->id}/toggle")->assertNotFound();
    $this->delete("/today/week/rules/{$ajena->id}")->assertNotFound();

    expect($ajena->fresh()->title)->not->toBe('Mía');
    expect($ajena->fresh()->active)->toBeTrue();
});

test('exige la tarea u obra del tipo elegido', function () {
    $this->post('/today/week/rules', ['title' => 'Ver', 'kind' => 'task', 'weekdays' => [1]])
        ->assertSessionHasErrors('task_id');
    $this->post('/today/week/rules', ['title' => 'Ver', 'kind' => 'media', 'weekdays' => [1]])
        ->assertSessionHasErrors('media_entry_id');
});
