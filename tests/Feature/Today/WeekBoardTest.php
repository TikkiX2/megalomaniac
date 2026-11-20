<?php

use App\Models\Day;
use App\Models\DayItem;
use App\Models\PlanRule;
use App\Models\ProjectTask;
use App\Models\User;

beforeEach(function () {
    // 2026-11-19 es jueves: su semana va del lunes 16 al domingo 22.
    $this->travelTo('2026-11-19 12:00:00');
    $this->user = User::factory()->create(['timezone' => 'UTC']);
    $this->actingAs($this->user);
});

afterEach(function () {
    $this->travelBack();
});

test('week board devuelve la semana actual de lunes a domingo', function () {
    $props = $this->get('/today/week')->assertOk()->viewData('page')['props'];

    expect($props['week'])->toBe([
        'start' => '2026-11-16',
        'end' => '2026-11-22',
        'label' => '16 nov 2026 – 22 nov 2026',
        'previous' => '2026-11-09',
        'next' => '2026-11-23',
        'is_current' => true,
    ]);

    $days = collect($props['days']);

    expect($days)->toHaveCount(7);
    expect($days->pluck('date')->all())->toBe([
        '2026-11-16',
        '2026-11-17',
        '2026-11-18',
        '2026-11-19',
        '2026-11-20',
        '2026-11-21',
        '2026-11-22',
    ]);
    expect($days->first())->toHaveKeys([
        'date',
        'weekday',
        'label',
        'is_today',
        'is_past',
        'is_future',
        'items',
        'preview',
        'materialized_rule_ids',
        'load',
    ]);
    expect($days->first()['weekday'])->toBe(1);
    expect($days->first()['label'])->toContain('Lunes');
    expect($days->first()['is_past'])->toBeTrue();
    expect($days->first()['load'])->toBe(['items' => 0, 'minutes' => 0]);
});

test('week board cruza el fin de año con el parametro week', function () {
    $props = $this->get('/today/week?week=2026-12-30')->assertOk()->viewData('page')['props'];

    expect($props['week']['start'])->toBe('2026-12-28');
    expect($props['week']['end'])->toBe('2027-01-03');
    expect($props['week']['previous'])->toBe('2026-12-21');
    expect($props['week']['next'])->toBe('2027-01-04');
    expect($props['week']['is_current'])->toBeFalse();
    expect(collect($props['days'])->pluck('date')->all())->toBe([
        '2026-12-28',
        '2026-12-29',
        '2026-12-30',
        '2026-12-31',
        '2027-01-01',
        '2027-01-02',
        '2027-01-03',
    ]);
    expect(Day::where('user_id', $this->user->id)->count())->toBe(0);
    expect(DayItem::whereHas('day', fn ($query) => $query->where('user_id', $this->user->id))->count())->toBe(0);
});

test('week board no escribe filas al navegar a una semana pasada', function () {
    $props = $this->get('/today/week?week=2026-11-09')->assertOk()->viewData('page')['props'];

    expect($props['week']['start'])->toBe('2026-11-09');
    expect($props['week']['end'])->toBe('2026-11-15');
    expect($props['week']['is_current'])->toBeFalse();
    expect(collect($props['days'])->pluck('date')->all())->toBe([
        '2026-11-09',
        '2026-11-10',
        '2026-11-11',
        '2026-11-12',
        '2026-11-13',
        '2026-11-14',
        '2026-11-15',
    ]);
    expect(Day::where('user_id', $this->user->id)->count())->toBe(0);
    expect(DayItem::whereHas('day', fn ($query) => $query->where('user_id', $this->user->id))->count())->toBe(0);
});

test('week board no escribe filas al navegar a una semana futura', function () {
    PlanRule::factory()->create([
        'user_id' => $this->user->id,
        'title' => 'Regla martes',
        'weekdays' => [2],
        'duration_min' => 25,
    ]);

    $props = $this->get('/today/week?week=2026-11-30')->assertOk()->viewData('page')['props'];

    expect($props['week']['start'])->toBe('2026-11-30');
    expect($props['week']['end'])->toBe('2026-12-06');
    expect($props['week']['is_current'])->toBeFalse();
    expect(collect($props['days'])->pluck('date')->all())->toBe([
        '2026-11-30',
        '2026-12-01',
        '2026-12-02',
        '2026-12-03',
        '2026-12-04',
        '2026-12-05',
        '2026-12-06',
    ]);

    $martes = collect($props['days'])->firstWhere('date', '2026-12-01');

    expect($martes['is_future'])->toBeTrue();
    expect($martes['items'])->toBe([]);
    expect(collect($martes['preview'])->pluck('title')->all())->toBe(['Regla martes']);
    expect($martes['load'])->toBe(['items' => 1, 'minutes' => 25]);

    expect(Day::where('user_id', $this->user->id)->count())->toBe(0);
    expect(DayItem::whereHas('day', fn ($query) => $query->where('user_id', $this->user->id))->count())->toBe(0);
});

test('week board cae en la semana actual con un week invalido', function (string $week) {
    $props = $this->get('/today/week?week='.$week)->assertOk()->viewData('page')['props'];

    expect($props['week']['start'])->toBe('2026-11-16');
    expect($props['week']['is_current'])->toBeTrue();
})->with(['no-es-fecha', '2026-02-30', '2026-11']);

test('week board normaliza cualquier dia del parametro week al lunes', function () {
    $props = $this->get('/today/week?week=2026-11-19')->assertOk()->viewData('page')['props'];

    expect($props['week']['start'])->toBe('2026-11-16');
    expect($props['week']['is_current'])->toBeTrue();
    expect(collect($props['days'])->pluck('date')->first())->toBe('2026-11-16');
});

test('week board materializa hoy y previsualiza el futuro sin escribir', function () {
    $jueves = PlanRule::factory()->create([
        'user_id' => $this->user->id,
        'title' => 'Regla jueves',
        'weekdays' => [4],
        'duration_min' => 30,
    ]);
    PlanRule::factory()->create([
        'user_id' => $this->user->id,
        'title' => 'Regla viernes',
        'weekdays' => [5],
        'duration_min' => 45,
    ]);

    $props = $this->get('/today/week')->assertOk()->viewData('page')['props'];
    $days = collect($props['days']);

    $hoy = $days->firstWhere('date', '2026-11-19');
    expect($hoy['is_today'])->toBeTrue();
    expect(collect($hoy['items'])->pluck('title')->all())->toBe(['Regla jueves']);
    expect($hoy['materialized_rule_ids'])->toBe([$jueves->id]);
    expect($hoy['preview'])->toBe([]);

    $viernes = $days->firstWhere('date', '2026-11-20');
    expect($viernes['is_future'])->toBeTrue();
    expect($viernes['items'])->toBe([]);
    expect($viernes['materialized_rule_ids'])->toBe([]);
    expect($viernes['preview'])->toHaveCount(1);
    expect($viernes['preview'][0]['rule_id'])->toBeInt();
    expect($viernes['preview'][0]['title'])->toBe('Regla viernes');

    expect(Day::where('user_id', $this->user->id)->whereDate('date', '2026-11-16')->exists())->toBeFalse();
    expect(Day::where('user_id', $this->user->id)->whereDate('date', '2026-11-20')->exists())->toBeFalse();
    expect(DayItem::whereHas('day', fn ($query) => $query->whereDate('date', '2026-11-20'))->count())->toBe(0);
});

test('week board previsualiza un dia pasado sin fila y sin escribir', function () {
    PlanRule::factory()->create([
        'user_id' => $this->user->id,
        'title' => 'Regla martes',
        'weekdays' => [2],
    ]);

    $props = $this->get('/today/week')->assertOk()->viewData('page')['props'];
    $martes = collect($props['days'])->firstWhere('date', '2026-11-17');

    expect($martes['is_past'])->toBeTrue();
    expect($martes['items'])->toBe([]);
    expect(collect($martes['preview'])->pluck('title')->all())->toBe(['Regla martes']);
    expect(Day::where('user_id', $this->user->id)->whereDate('date', '2026-11-17')->exists())->toBeFalse();
});

test('week board incluye los items de una fila futura existente', function () {
    $viernes = Day::factory()->create(['user_id' => $this->user->id, 'date' => '2026-11-20']);
    DayItem::factory()->create([
        'day_id' => $viernes->id,
        'title' => 'Suelta',
        'anchor' => 'no_anchor',
        'duration_min' => 20,
    ]);

    $props = $this->get('/today/week')->assertOk()->viewData('page')['props'];

    expect(collect($props['days'])->firstWhere('date', '2026-11-20')['items'])->toHaveCount(1);
});

test('week pool expone las fechas agendadas dentro de la semana', function () {
    $martes = ProjectTask::factory()->create([
        'user_id' => $this->user->id,
        'project_id' => null,
        'title' => 'Martes',
        'in_week' => true,
    ]);
    $doble = ProjectTask::factory()->create([
        'user_id' => $this->user->id,
        'project_id' => null,
        'title' => 'Doble',
        'in_week' => true,
    ]);
    $fuera = ProjectTask::factory()->create([
        'user_id' => $this->user->id,
        'project_id' => null,
        'title' => 'Fuera',
        'in_week' => true,
    ]);
    $sinFecha = ProjectTask::factory()->create([
        'user_id' => $this->user->id,
        'project_id' => null,
        'title' => 'Sin fecha',
        'in_week' => true,
    ]);

    weekBoardScheduleOn('2026-11-17', $martes);
    weekBoardScheduleOn('2026-11-17', $doble);
    weekBoardScheduleOn('2026-11-19', $doble);
    weekBoardScheduleOn('2026-11-24', $fuera);

    $props = $this->get('/today/week')->assertOk()->viewData('page')['props'];
    $pool = collect($props['pool'])->keyBy('title');

    expect($pool['Martes']['scheduled_dates'])->toBe(['2026-11-17']);
    expect($pool['Doble']['scheduled_dates'])->toBe(['2026-11-17', '2026-11-19']);
    expect($pool['Fuera']['scheduled_dates'])->toBe([]);
    expect($pool['Sin fecha']['scheduled_dates'])->toBe([]);
});

test('week pool no cuenta como agendada una ocurrencia liberada', function () {
    $saltada = ProjectTask::factory()->create([
        'user_id' => $this->user->id,
        'project_id' => null,
        'title' => 'Saltada',
        'in_week' => true,
    ]);
    $pendiente = ProjectTask::factory()->create([
        'user_id' => $this->user->id,
        'project_id' => null,
        'title' => 'Pendiente',
        'in_week' => true,
    ]);

    weekBoardScheduleOn('2026-11-17', $saltada)->update(['state' => 'released']);
    weekBoardScheduleOn('2026-11-19', $pendiente);

    $props = $this->get('/today/week')->assertOk()->viewData('page')['props'];
    $pool = collect($props['pool'])->keyBy('title');

    // `released` ocupa el día pero no está programada: marcarla así bloqueaba
    // volver a planificarla y deshabilitaba esa fecha en "Mover a…".
    expect($pool['Saltada']['scheduled_dates'])->toBe([]);
    expect($pool['Pendiente']['scheduled_dates'])->toBe(['2026-11-19']);
});

test('week pool no mezcla las fechas agendadas de otro usuario', function () {
    $otro = User::factory()->create(['timezone' => 'UTC']);
    $propia = ProjectTask::factory()->create([
        'user_id' => $this->user->id,
        'project_id' => null,
        'title' => 'Propia',
        'in_week' => true,
    ]);
    weekBoardScheduleOn('2026-11-17', $propia);

    // Fila ajena que referencia una tarea propia: no debe contar como agendada.
    $diaAjeno = Day::factory()->create(['user_id' => $otro->id, 'date' => '2026-11-18']);
    DayItem::factory()->create([
        'day_id' => $diaAjeno->id,
        'task_id' => $propia->id,
        'title' => 'Propia',
        'anchor' => 'no_anchor',
    ]);

    $props = $this->get('/today/week')->assertOk()->viewData('page')['props'];

    expect(collect($props['pool'])->firstWhere('id', $propia->id)['scheduled_dates'])->toBe(['2026-11-17']);
});

test('week board calcula la carga con items y previews sin duplicar reglas', function () {
    PlanRule::factory()->create([
        'user_id' => $this->user->id,
        'title' => 'Regla jueves',
        'weekdays' => [4],
        'duration_min' => 30,
    ]);
    PlanRule::factory()->create([
        'user_id' => $this->user->id,
        'title' => 'Regla viernes',
        'weekdays' => [5],
        'duration_min' => 45,
    ]);

    $viernes = Day::factory()->create(['user_id' => $this->user->id, 'date' => '2026-11-20']);
    DayItem::factory()->create([
        'day_id' => $viernes->id,
        'title' => 'Suelta',
        'anchor' => 'no_anchor',
        'duration_min' => 20,
    ]);

    $props = $this->get('/today/week')->assertOk()->viewData('page')['props'];
    $days = collect($props['days'])->keyBy('date');

    expect($days['2026-11-19']['load'])->toBe(['items' => 1, 'minutes' => 30]);
    expect($days['2026-11-20']['load'])->toBe(['items' => 2, 'minutes' => 65]);
    expect($days['2026-11-17']['load'])->toBe(['items' => 0, 'minutes' => 0]);
});

test('week board conserva pool, candidates, weekdays, rules y filtros', function () {
    ProjectTask::factory()->create([
        'user_id' => $this->user->id,
        'project_id' => null,
        'title' => 'En pool',
        'priority' => 'Low',
        'in_week' => true,
    ]);
    ProjectTask::factory()->create([
        'user_id' => $this->user->id,
        'project_id' => null,
        'title' => 'Coincide',
        'priority' => 'Low',
        'in_week' => false,
    ]);
    ProjectTask::factory()->create([
        'user_id' => $this->user->id,
        'project_id' => null,
        'title' => 'No coincide',
        'priority' => 'High',
        'in_week' => false,
    ]);
    $regla = PlanRule::factory()->create(['user_id' => $this->user->id, 'weekdays' => [4]]);

    $props = $this->get('/today/week?priority=Low')->assertOk()->viewData('page')['props'];

    expect($props)->toHaveKeys(['pool', 'candidates', 'weekdays', 'rules', 'filters', 'limit', 'hasMoreCandidates']);
    expect(collect($props['candidates'])->pluck('title')->all())->toBe(['Coincide']);
    expect(collect($props['pool'])->pluck('title')->all())->toBe(['En pool']);
    expect($props['weekdays'])->toHaveCount(7);
    expect(collect($props['rules'])->pluck('id')->all())->toBe([$regla->id]);
    expect($props['filters'])->toBe(['priority' => 'Low']);
    expect($props['limit'])->toBe(20);
    expect($props['hasMoreCandidates'])->toBeFalse();
});

/**
 * Agenda una tarea en la fecha dada sin pasar por la materialización de reglas.
 */
function weekBoardScheduleOn(string $date, ProjectTask $task): DayItem
{
    $day = Day::query()
        ->where('user_id', $task->user_id)
        ->whereDate('date', $date)
        ->first();

    if ($day === null) {
        $day = Day::factory()->create([
            'user_id' => $task->user_id,
            'date' => $date,
        ]);
    }

    return DayItem::factory()->create([
        'day_id' => $day->id,
        'task_id' => $task->id,
        'title' => $task->title,
        'anchor' => 'no_anchor',
    ]);
}
