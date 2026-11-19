<?php

use App\Models\PlanRule;
use App\Models\User;
use Illuminate\Validation\ValidationException;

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

test('rechaza kind y weekdays invalidos', function () {
    $user = User::factory()->create();

    expect(fn () => PlanRule::factory()->create(['user_id' => $user->id, 'kind' => 'otro']))
        ->toThrow(ValidationException::class);
    expect(fn () => PlanRule::factory()->create(['user_id' => $user->id, 'weekdays' => []]))
        ->toThrow(ValidationException::class);
    expect(fn () => PlanRule::factory()->create(['user_id' => $user->id, 'weekdays' => [2, 2]]))
        ->toThrow(ValidationException::class);
    expect(fn () => PlanRule::factory()->create(['user_id' => $user->id, 'weekdays' => [7]]))
        ->toThrow(ValidationException::class);
});

test('rechaza anchor invalido', function () {
    $user = User::factory()->create();

    expect(fn () => PlanRule::factory()->create(['user_id' => $user->id, 'anchor' => 'garbage']))
        ->toThrow(ValidationException::class);
});

test('rechaza ciclos en after_rule_id', function () {
    $user = User::factory()->create();
    $first = PlanRule::factory()->create(['user_id' => $user->id]);
    $second = PlanRule::factory()->create(['user_id' => $user->id, 'after_rule_id' => $first->id]);

    expect(fn () => $first->update(['after_rule_id' => $second->id]))
        ->toThrow(ValidationException::class);
});
