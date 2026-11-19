<?php

use App\Models\DayItem;
use App\Models\PlanRule;
use App\Models\User;
use App\Services\Today\PlanDayService;

beforeEach(function () {
    $this->user = User::factory()->create(['timezone' => 'UTC']);
    $this->service = app(PlanDayService::class);
    $this->martes = '2026-11-24'; // martes
    $this->travelTo('2026-11-24 12:00:00');
});

afterEach(function () {
    $this->travelBack();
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

test('no re-encadena una ocurrencia existente cuyo after_item_id fue quitado', function () {
    $a = PlanRule::factory()->create(['user_id' => $this->user->id, 'weekdays' => [2], 'title' => 'Cenar', 'position' => 1]);
    $b = PlanRule::factory()->create(['user_id' => $this->user->id, 'weekdays' => [2], 'title' => 'Zelda', 'position' => 2, 'after_rule_id' => $a->id]);

    $day = $this->service->ensure($this->user, $this->martes);
    $zelda = $day->items()->where('rule_id', $b->id)->first();
    $zelda->update(['after_item_id' => null]);

    $this->service->ensure($this->user, $this->martes);
    expect($zelda->fresh()->after_item_id)->toBeNull();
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
