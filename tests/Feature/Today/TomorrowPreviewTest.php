<?php

use App\Models\Day;
use App\Models\DayItem;
use App\Models\MediaEntry;
use App\Models\PlanRule;
use App\Models\Project;
use App\Models\ProjectTask;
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

test('poner hoy rechaza items que no estan pendientes', function () {
    $user = User::factory()->create(['timezone' => 'UTC']);
    $this->actingAs($user);

    $ayer = Day::factory()->create(['user_id' => $user->id, 'date' => now()->subDay()->toDateString()]);
    $item = DayItem::factory()->create([
        'day_id' => $ayer->id,
        'title' => 'Ver Peli',
        'kind' => 'media',
        'state' => 'done',
        'done_at' => now(),
        'anchor' => 'no_anchor',
    ]);

    $this->post("/today/tomorrow/{$item->id}/put-today")->assertStatus(422);

    expect($item->fresh()->state)->toBe('done');
    expect(DayItem::whereHas('day', fn ($q) => $q->whereDate('date', now()->toDateString()))->count())->toBe(0);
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

test('dia incluye los items salteados para poder restaurarlos', function () {
    $user = User::factory()->create(['timezone' => 'UTC']);
    $this->actingAs($user);
    $this->travelTo('2026-11-23 12:00:00'); // lunes; mañana es el 24

    $manana = Day::factory()->create(['user_id' => $user->id, 'date' => '2026-11-24']);
    DayItem::factory()->create([
        'day_id' => $manana->id,
        'title' => 'Salteada',
        'state' => 'released',
        'anchor' => 'no_anchor',
    ]);

    $props = $this->get('/today/tomorrow?target=tomorrow')->assertOk()->viewData('page')['props'];

    $item = collect($props['dia']['items'])->firstWhere('title', 'Salteada');

    expect($item)->not->toBeNull();
    expect($item['state'])->toBe('released');
});

test('dia trae la obra vinculada con portada y progreso', function () {
    $user = User::factory()->create(['timezone' => 'UTC']);
    $this->actingAs($user);
    $this->travelTo('2026-11-23 12:00:00');

    $media = MediaEntry::factory()->create([
        'user_id' => $user->id,
        'title' => 'Peli',
        'cover_url' => 'https://example.test/peli.jpg',
        'progress_current' => 3,
        'progress_total' => 10,
    ]);
    $manana = Day::factory()->create(['user_id' => $user->id, 'date' => '2026-11-24']);
    DayItem::factory()->create([
        'day_id' => $manana->id,
        'title' => 'Ver Peli',
        'kind' => 'media',
        'media_entry_id' => $media->id,
        'anchor' => 'no_anchor',
    ]);

    $props = $this->get('/today/tomorrow?target=tomorrow')->assertOk()->viewData('page')['props'];

    $item = collect($props['dia']['items'])->firstWhere('kind', 'media');

    expect($item['media'])->not->toBeNull();
    expect($item['media']['title'])->toBe('Peli');
    expect($item['media']['cover_url'])->toBe('https://example.test/peli.jpg');
    expect($item['media']['progress_current'])->toBe(3);
    expect($item['media']['progress_total'])->toBe(10);
    expect($item['media']['progress_unit'])->toBe('views');
});

test('dia trae la tarea y su proyecto anidados', function () {
    $user = User::factory()->create(['timezone' => 'UTC']);
    $this->actingAs($user);
    $this->travelTo('2026-11-23 12:00:00');

    $proyecto = Project::factory()->create(['user_id' => $user->id, 'name' => 'Casa', 'type' => 'personal', 'color' => '#EF4444']);
    $tarea = ProjectTask::factory()->create(['user_id' => $user->id, 'project_id' => $proyecto->id, 'title' => 'Lavar ropa']);
    $manana = Day::factory()->create(['user_id' => $user->id, 'date' => '2026-11-24']);
    DayItem::factory()->create([
        'day_id' => $manana->id,
        'title' => 'Lavar ropa',
        'kind' => 'task',
        'task_id' => $tarea->id,
        'anchor' => 'no_anchor',
    ]);

    $props = $this->get('/today/tomorrow?target=tomorrow')->assertOk()->viewData('page')['props'];

    $item = collect($props['dia']['items'])->firstWhere('kind', 'task');

    expect($item['task'])->toBe(['id' => $tarea->id, 'title' => 'Lavar ropa']);
    expect($item['project'])->toBe(['id' => $proyecto->id, 'name' => 'Casa', 'color' => '#EF4444']);
});
