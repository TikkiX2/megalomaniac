<?php

use App\Models\MediaEntry;
use App\Models\PlanRule;
use App\Models\ProjectTask;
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

test('rechaza titulos de mas de 160 caracteres', function () {
    $user = User::factory()->create();

    expect(fn () => PlanRule::factory()->create(['user_id' => $user->id, 'title' => str_repeat('a', 161)]))
        ->toThrow(ValidationException::class);

    $rule = PlanRule::factory()->create(['user_id' => $user->id, 'title' => str_repeat('a', 160)]);

    expect(mb_strlen($rule->title))->toBe(160);
});

test('rechaza anchor invalido', function () {
    $user = User::factory()->create();

    expect(fn () => PlanRule::factory()->create(['user_id' => $user->id, 'anchor' => 'garbage']))
        ->toThrow(ValidationException::class);
});

test('el kind manda sobre sus enlaces', function () {
    $user = User::factory()->create();
    $task = ProjectTask::factory()->create(['user_id' => $user->id]);
    $media = MediaEntry::factory()->create(['user_id' => $user->id]);

    expect(fn () => PlanRule::factory()->create(['user_id' => $user->id, 'kind' => 'task']))
        ->toThrow(ValidationException::class);
    expect(fn () => PlanRule::factory()->create(['user_id' => $user->id, 'kind' => 'media']))
        ->toThrow(ValidationException::class);
    expect(fn () => PlanRule::factory()->create([
        'user_id' => $user->id,
        'kind' => 'obligation',
        'task_id' => $task->id,
    ]))->toThrow(ValidationException::class);
    expect(fn () => PlanRule::factory()->create([
        'user_id' => $user->id,
        'kind' => 'task',
        'task_id' => $task->id,
        'media_entry_id' => $media->id,
    ]))->toThrow(ValidationException::class);

    $valid = PlanRule::factory()->create([
        'user_id' => $user->id,
        'kind' => 'media',
        'media_entry_id' => $media->id,
    ]);

    expect($valid->kind)->toBe('media');
    expect($valid->fresh()->task_id)->toBeNull();
});

test('rechaza ciclos en after_rule_id', function () {
    $user = User::factory()->create();
    $first = PlanRule::factory()->create(['user_id' => $user->id]);
    $second = PlanRule::factory()->create(['user_id' => $user->id, 'after_rule_id' => $first->id]);

    expect(fn () => $first->update(['after_rule_id' => $second->id]))
        ->toThrow(ValidationException::class);
});
