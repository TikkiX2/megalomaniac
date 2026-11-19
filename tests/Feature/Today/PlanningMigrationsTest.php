<?php

use App\Models\Day;
use App\Models\DayItem;
use App\Models\PlanRule;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->planningFieldsMigration = require database_path('migrations/2026_11_19_120001_add_planning_fields_to_day_items.php');
    $this->legacyBlocksMigration = require database_path('migrations/2026_11_19_120002_migrate_blocks_and_drop_legacy.php');
});

test('el rollback renumera todas las filas del día, incluidas las released', function () {
    $user = User::factory()->create();
    $day = Day::factory()->create(['user_id' => $user->id, 'date' => '2026-11-19']);
    $otroDia = Day::factory()->create(['user_id' => $user->id, 'date' => '2026-11-20']);

    $primero = DayItem::factory()->create(['day_id' => $day->id, 'position' => 0, 'state' => 'pending']);
    $liberado = DayItem::factory()->create(['day_id' => $day->id, 'position' => 0, 'state' => 'released']);
    $tercero = DayItem::factory()->create(['day_id' => $day->id, 'position' => 0, 'state' => 'done']);
    $ajeno = DayItem::factory()->create(['day_id' => $otroDia->id, 'position' => 7]);

    $this->planningFieldsMigration->down();

    expect(DayItem::where('day_id', $day->id)->orderBy('position')->pluck('position')->all())->toBe([1, 2, 3])
        ->and($primero->fresh()->position)->toBe(1)
        ->and($liberado->fresh()->position)->toBe(2)
        ->and($tercero->fresh()->position)->toBe(3)
        ->and($ajeno->fresh()->position)->toBe(1);
});

test('el índice único recreado acepta el rollback con posiciones repetidas y released', function () {
    $user = User::factory()->create();
    $day = Day::factory()->create(['user_id' => $user->id, 'date' => '2026-11-19']);

    DayItem::factory()->count(4)->create(['day_id' => $day->id, 'position' => 0, 'state' => 'pending']);
    DayItem::factory()->count(2)->create(['day_id' => $day->id, 'position' => 0, 'state' => 'released']);

    $this->planningFieldsMigration->down();

    $posiciones = DayItem::where('day_id', $day->id)->pluck('position');

    expect($posiciones->count())->toBe(6)
        ->and($posiciones->unique()->count())->toBe(6)
        ->and($posiciones->sort()->values()->all())->toBe([1, 2, 3, 4, 5, 6]);

    $indice = collect(Schema::getIndexes('day_items'))
        ->firstWhere('name', 'day_items_day_position_visible');

    expect($indice)->not->toBeNull();
});

test('el down no reimporta los blocks ya copiados al volver a migrar', function () {
    $user = User::factory()->create();
    $block = PlanRule::factory()->create([
        'user_id' => $user->id,
        'title' => 'Desayuno',
        'kind' => 'obligation',
        'task_id' => null,
        'media_entry_id' => null,
        'weekdays' => [3],
        'start_time' => '08:00',
        'duration_min' => 30,
    ]);
    $semanal = PlanRule::factory()->create([
        'user_id' => $user->id,
        'title' => 'Lunes y martes',
        'weekdays' => [1, 2],
        'start_time' => '09:00',
    ]);

    $this->legacyBlocksMigration->down();

    expect(DB::table('blocks')->count())->toBe(1)
        ->and(DB::table('blocks')->value('label'))->toBe('Desayuno')
        ->and(PlanRule::count())->toBe(1)
        ->and(PlanRule::first()->id)->toBe($semanal->id)
        ->and(PlanRule::find($block->id))->toBeNull();

    $this->legacyBlocksMigration->down();

    expect(DB::table('blocks')->count())->toBe(1);

    $this->legacyBlocksMigration->up();

    expect(Schema::hasTable('blocks'))->toBeFalse()
        ->and(PlanRule::count())->toBe(2)
        ->and(PlanRule::where('title', 'Desayuno')->count())->toBe(1)
        ->and(PlanRule::where('title', 'Lunes y martes')->count())->toBe(1);
});
