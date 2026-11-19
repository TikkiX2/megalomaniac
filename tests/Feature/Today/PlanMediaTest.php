<?php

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
    $own = MediaEntry::factory()->create(['user_id' => $this->user->id, 'title' => 'Zelda']);
    // La obra ajena también coincide con la búsqueda: sin el filtro por
    // usuario el test fallaría.
    MediaEntry::factory()->create(['user_id' => User::factory()->create()->id, 'title' => 'Zelda de otro']);

    $this->getJson('/today/media?q=zel')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.id', $own->id)
        ->assertJsonPath('data.0.title', 'Zelda');
});

test('el selector ignora mayusculas', function () {
    $upper = MediaEntry::factory()->create(['user_id' => $this->user->id, 'title' => 'Dark Souls']);
    $lower = MediaEntry::factory()->create(['user_id' => $this->user->id, 'title' => 'outer wilds']);

    $this->getJson('/today/media?q=dark souls')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.id', $upper->id);

    $this->getJson('/today/media?q=OUTER')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.id', $lower->id);
});

test('el selector trata los comodines como texto literal', function () {
    MediaEntry::factory()->create(['user_id' => $this->user->id, 'title' => 'Zelda']);
    MediaEntry::factory()->create(['user_id' => $this->user->id, 'title' => '100% Wolf']);

    $this->getJson('/today/media?q=%25')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.title', '100% Wolf');
});
