<?php

use App\Models\Day;
use App\Models\DayItem;
use App\Models\MediaEntry;
use App\Models\PlanRule;
use App\Models\User;
use Illuminate\Support\Facades\DB;

test('tomorrow previsualiza reglas sin persistir', function () {
    $user = User::factory()->create(['timezone' => 'UTC']);
    $this->actingAs($user);
    $this->travelTo('2026-11-23 12:00:00'); // lunes
    PlanRule::factory()->create(['user_id' => $user->id, 'weekdays' => [2], 'title' => 'Lavar']);

    $props = $this->get('/today/tomorrow?target=tomorrow')->assertOk()->viewData('page')['props'];

    expect($props['preview']['rules'][0]['title'])->toBe('Lavar');
    expect(DB::table('day_items')->count())->toBe(0);
});

test('el guardado masivo de tomorrow ya no existe', function () {
    $this->actingAs(User::factory()->create());
    // El GET de la página sigue en la misma URI, así que el router responde 405.
    $this->post('/today/tomorrow', [])->assertStatus(405);
});

test('poner hoy conserva kind, media y tiempos del item', function () {
    $user = User::factory()->create(['timezone' => 'UTC']);
    $this->actingAs($user);
    $media = MediaEntry::factory()->create(['user_id' => $user->id, 'title' => 'Peli']);

    $ayer = Day::factory()->create(['user_id' => $user->id, 'date' => now()->subDay()->toDateString()]);
    $item = DayItem::factory()->create([
        'day_id' => $ayer->id,
        'title' => 'Ver Peli',
        'kind' => 'media',
        'media_entry_id' => $media->id,
        'anchor' => 'no_anchor',
        'start_time' => '21:30',
        'duration_min' => 90,
        'position' => 1,
    ]);

    $this->post("/today/tomorrow/{$item->id}/put-today")->assertRedirect();

    $hoy = DayItem::whereHas('day', fn ($q) => $q->where('user_id', $user->id)->whereDate('date', now()->toDateString()))->first();

    expect($hoy->kind)->toBe('media');
    expect($hoy->media_entry_id)->toBe($media->id);
    expect($hoy->start_time)->toBe('21:30');
    expect($hoy->duration_min)->toBe(90);
    expect($item->fresh()->state)->toBe('released');
});

test('poner hoy no arrastra cadenas de otro dia', function () {
    $user = User::factory()->create(['timezone' => 'UTC']);
    $this->actingAs($user);

    $ayer = Day::factory()->create(['user_id' => $user->id, 'date' => now()->subDay()->toDateString()]);
    $padre = DayItem::factory()->create(['day_id' => $ayer->id, 'title' => 'Cenar', 'position' => 1]);
    $hijo = DayItem::factory()->create([
        'day_id' => $ayer->id,
        'title' => 'Lavar',
        'anchor' => 'no_anchor',
        'after_item_id' => $padre->id,
        'position' => 2,
    ]);

    $this->post("/today/tomorrow/{$hijo->id}/put-today")->assertRedirect();

    $hoy = DayItem::whereHas('day', fn ($q) => $q->where('user_id', $user->id)->whereDate('date', now()->toDateString()))->first();

    expect($hoy->after_item_id)->toBeNull();
    expect($hoy->anchor)->toBe('no_anchor');
});
