<?php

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
