<?php

use App\Models\MediaEntry;
use App\Models\PlanRule;
use App\Models\ProjectTask;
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

test('actualiza titulo, dias y ancla de una regla existente', function () {
    $rule = PlanRule::factory()->create([
        'user_id' => $this->user->id,
        'title' => 'Vieja',
        'weekdays' => [1],
        'anchor' => 'wake_up',
    ]);

    $this->patch("/today/week/rules/{$rule->id}", [
        'title' => 'Nueva',
        'weekdays' => [0, 3],
        'anchor' => 'after_gym',
    ])->assertRedirect()->assertSessionHasNoErrors();

    $fresh = $rule->fresh();

    expect($fresh->title)->toBe('Nueva');
    expect($fresh->weekdays)->toBe([0, 3]);
    expect($fresh->anchor)->toBe('after_gym');
    expect($fresh->kind)->toBe('obligation');
});

test('patch no rompe el vinculo entre kind y su enlace', function () {
    $task = ProjectTask::factory()->create(['user_id' => $this->user->id]);
    $media = MediaEntry::factory()->create(['user_id' => $this->user->id]);

    $obligation = PlanRule::factory()->create(['user_id' => $this->user->id, 'kind' => 'obligation']);

    $this->patch("/today/week/rules/{$obligation->id}", ['kind' => 'task'])
        ->assertSessionHasErrors('task_id');
    expect($obligation->fresh()->kind)->toBe('obligation');

    $taskRule = PlanRule::factory()->create([
        'user_id' => $this->user->id,
        'kind' => 'task',
        'task_id' => $task->id,
    ]);

    $this->patch("/today/week/rules/{$taskRule->id}", ['title' => 'Renombrada'])
        ->assertRedirect()
        ->assertSessionHasNoErrors();

    expect($taskRule->fresh()->task_id)->toBe($task->id);
    expect($taskRule->fresh()->title)->toBe('Renombrada');

    $this->patch("/today/week/rules/{$taskRule->id}", ['media_entry_id' => $media->id])
        ->assertSessionHasErrors('media_entry_id');

    expect($taskRule->fresh()->media_entry_id)->toBeNull();
});

test('una regla cuya obra fue borrada se puede desactivar', function () {
    $media = MediaEntry::factory()->create(['user_id' => $this->user->id]);
    $rule = PlanRule::factory()->create([
        'user_id' => $this->user->id,
        'kind' => 'media',
        'media_entry_id' => $media->id,
        'active' => true,
    ]);

    // El FK es nullOnDelete: la obra desaparece de la biblioteca y la regla
    // queda sin enlace sin pasar por el modelo.
    $media->delete();

    expect($rule->fresh()->media_entry_id)->toBeNull();

    $this->post("/today/week/rules/{$rule->id}/toggle")
        ->assertRedirect()
        ->assertSessionHasNoErrors();

    $fresh = $rule->fresh();

    expect($fresh)->not->toBeNull();
    expect($fresh->active)->toBeFalse();
    expect($fresh->media_entry_id)->toBeNull();
});

test('edita una regla cuya obra fue borrada', function () {
    $media = MediaEntry::factory()->create(['user_id' => $this->user->id]);
    $rule = PlanRule::factory()->create([
        'user_id' => $this->user->id,
        'kind' => 'media',
        'media_entry_id' => $media->id,
        'title' => 'Ver algo',
        'weekdays' => [0],
        'anchor' => 'wake_up',
    ]);

    $media->delete();

    $this->patch("/today/week/rules/{$rule->id}", [
        'title' => 'Nuevo',
        'weekdays' => [1, 3],
        'anchor' => 'after_meal',
    ])->assertRedirect()->assertSessionHasNoErrors();

    $fresh = $rule->fresh();

    expect($fresh)->not->toBeNull();
    expect($fresh->title)->toBe('Nuevo');
    expect($fresh->weekdays)->toBe([1, 3]);
    expect($fresh->anchor)->toBe('after_meal');
    expect($fresh->kind)->toBe('media');
    expect($fresh->media_entry_id)->toBeNull();
});

test('desactiva una regla cuya obra fue borrada', function () {
    $media = MediaEntry::factory()->create(['user_id' => $this->user->id]);
    $rule = PlanRule::factory()->create([
        'user_id' => $this->user->id,
        'kind' => 'media',
        'media_entry_id' => $media->id,
        'active' => true,
    ]);

    $media->delete();

    $this->delete("/today/week/rules/{$rule->id}")
        ->assertRedirect()
        ->assertSessionHasNoErrors();

    $fresh = $rule->fresh();

    expect($fresh)->not->toBeNull();
    expect($fresh->active)->toBeFalse();
    expect($fresh->media_entry_id)->toBeNull();
});
