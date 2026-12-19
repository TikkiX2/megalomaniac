<?php

namespace App\Http\Controllers\Today;

use App\Http\Controllers\Controller;
use App\Models\Day;
use App\Models\DayItem;
use App\Models\PlanRule;
use App\Models\ProjectTask;
use App\Models\User;
use App\Services\Today\DayPayloadService;
use App\Services\Today\PlanDayService;
use App\Services\Today\TaskFilterService;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Inertia\Inertia;

class WeekController extends Controller
{
    private const WEEKDAY_LABELS = [
        'Domingo',
        'Lunes',
        'Martes',
        'Miércoles',
        'Jueves',
        'Viernes',
        'Sábado',
    ];

    private const MONTH_LABELS = [
        'ene',
        'feb',
        'mar',
        'abr',
        'may',
        'jun',
        'jul',
        'ago',
        'sep',
        'oct',
        'nov',
        'dic',
    ];

    public function index(
        Request $request,
        TaskFilterService $taskFilters,
        PlanDayService $planDayService,
        DayPayloadService $dayPayload,
    ) {
        $user = $request->user();
        $userId = $user->id;
        $timezone = $user->localTimezone();
        $filters = $taskFilters->resolve($request, 'week');
        $limit = $this->resolveLimit($request);
        $options = $taskFilters->options($userId);

        $weekStart = $this->resolveWeekStart($request, $timezone);
        $weekEnd = $weekStart->addDays(6);
        $today = CarbonImmutable::now($timezone)->toDateString();

        $poolTasks = ProjectTask::where('user_id', $userId)
            ->inWeek()
            ->notDone()
            ->notArchived()
            ->applyFilters($filters)
            ->with('project:id,name,color')
            ->orderBy('sort_order')
            ->get(['id', 'title', 'project_id']);

        $scheduledDates = $this->scheduledDatesByTask(
            $userId,
            $poolTasks->pluck('id')->all(),
            $weekStart,
            $weekEnd,
        );

        $pool = $poolTasks->map(fn (ProjectTask $task): array => [
            'id' => $task->id,
            'title' => $task->title,
            'project' => $task->project === null ? null : [
                'id' => $task->project->id,
                'name' => $task->project->name,
                'color' => $task->project->color,
            ],
            'scheduled_dates' => $scheduledDates->get($task->id, []),
        ]);

        $candidateRows = ProjectTask::where('user_id', $userId)
            ->notDone()
            ->notArchived()
            ->where('in_week', false)
            ->applyFilters($filters)
            ->with('project:id,name,color')
            ->orderBy('created_at')
            ->orderBy('id')
            ->limit($limit + 1)
            ->get(['id', 'title', 'created_at', 'project_id']);

        $hasMoreCandidates = $candidateRows->count() > $limit;
        $candidates = $candidateRows->take($limit)->values();

        $allRules = PlanRule::where('user_id', $userId)
            ->with([
                'task:id,title',
                'mediaEntry:id,title,type,cover_url,progress_current,progress_total,progress_unit',
            ])
            ->orderBy('position')
            ->orderBy('id')
            ->get();

        $rules = $allRules->map(fn (PlanRule $rule): array => $this->rulePayload($rule));

        $weekdays = collect(range(0, 6))
            ->map(fn (int $weekday): array => [
                'weekday' => $weekday,
                'label' => self::WEEKDAY_LABELS[$weekday],
                'rules' => $rules
                    ->filter(fn (array $rule): bool => in_array($weekday, $rule['weekdays'], true))
                    ->values()
                    ->all(),
            ])
            ->all();

        return Inertia::render('today/Week', [
            'pool' => $pool,
            'overloaded' => $poolTasks->count() > 7,
            'candidates' => $candidates,
            'projects' => $options['projects'],
            'availableTags' => $options['tags'],
            'filters' => $filters,
            'limit' => $limit,
            'hasMoreCandidates' => $hasMoreCandidates,
            'weekdays' => $weekdays,
            'rules' => $rules->values()->all(),
            'week' => $this->weekPayload($weekStart, $today),
            'days' => $this->weekDays($user, $weekStart, $today, $allRules, $planDayService, $dayPayload),
        ]);
    }

    /**
     * Semana mostrada: `?week=Y-m-d` normalizado al lunes; si falta o no es una
     * fecha real, la semana actual del usuario.
     */
    private function resolveWeekStart(Request $request, string $timezone): CarbonImmutable
    {
        $requested = $request->query('week');
        $parsed = null;

        if (is_string($requested) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $requested) === 1) {
            try {
                $parsed = CarbonImmutable::createFromFormat('!Y-m-d', $requested, $timezone);
            } catch (\Throwable) {
                $parsed = null;
            }
        }

        // El round-trip descarta fechas que PHP desplaza (2026-02-30 → 2026-03-02).
        if ($parsed instanceof CarbonImmutable && $parsed->format('Y-m-d') === $requested) {
            return $parsed->startOfWeek(CarbonImmutable::MONDAY)->startOfDay();
        }

        return CarbonImmutable::now($timezone)->startOfWeek(CarbonImmutable::MONDAY)->startOfDay();
    }

    /**
     * @return array{start: string, end: string, label: string, previous: string, next: string, is_current: bool}
     */
    private function weekPayload(CarbonImmutable $weekStart, string $today): array
    {
        $weekEnd = $weekStart->addDays(6);
        $currentWeekStart = CarbonImmutable::parse($today)->startOfWeek(CarbonImmutable::MONDAY);

        return [
            'start' => $weekStart->toDateString(),
            'end' => $weekEnd->toDateString(),
            'label' => sprintf(
                '%d %s %d – %d %s %d',
                $weekStart->day,
                self::MONTH_LABELS[$weekStart->month - 1],
                $weekStart->year,
                $weekEnd->day,
                self::MONTH_LABELS[$weekEnd->month - 1],
                $weekEnd->year,
            ),
            'previous' => $weekStart->subWeek()->toDateString(),
            'next' => $weekStart->addWeek()->toDateString(),
            'is_current' => $weekStart->toDateString() === $currentWeekStart->toDateString(),
        ];
    }

    /**
     * Los siete días del tablero. Solo hoy se materializa; el resto lee la fila
     * existente (si la hay) y calcula su vista previa sobre las reglas activas.
     *
     * @param  Collection<int, PlanRule>  $allRules
     * @return array<int, array<string, mixed>>
     */
    private function weekDays(
        User $user,
        CarbonImmutable $weekStart,
        string $today,
        Collection $allRules,
        PlanDayService $planDayService,
        DayPayloadService $dayPayload,
    ): array {
        $existingDays = Day::query()
            ->where('user_id', $user->id)
            ->whereDate('date', '>=', $weekStart->toDateString())
            ->whereDate('date', '<=', $weekStart->addDays(6)->toDateString())
            ->with([
                'items.task:id,title,project_id',
                'items.task.project:id,name,color',
                'items.mediaEntry:id,title,type,cover_url,progress_current,progress_total,progress_unit',
            ])
            ->get()
            ->keyBy(fn (Day $day): string => $day->date->toDateString());

        $rulesByWeekday = $this->activeRulesByWeekday($allRules);

        $days = [];

        for ($offset = 0; $offset < 7; $offset++) {
            $date = $weekStart->addDays($offset);
            $dateString = $date->toDateString();
            $isToday = $dateString === $today;

            $day = $isToday ? $planDayService->ensure($user, $dateString) : $existingDays->get($dateString);
            $items = $day === null ? [] : $dayPayload->for($day)['items'];

            $materializedRuleIds = collect($items)
                ->pluck('rule_id')
                ->filter(fn (mixed $ruleId): bool => $ruleId !== null)
                ->unique()
                ->values()
                ->all();

            $preview = $rulesByWeekday->get($date->dayOfWeek, collect())
                ->reject(fn (PlanRule $rule): bool => in_array($rule->id, $materializedRuleIds, true))
                ->map(fn (PlanRule $rule): array => $this->previewRulePayload($rule))
                ->values()
                ->all();

            $days[] = [
                'date' => $dateString,
                'weekday' => $date->dayOfWeek,
                'label' => self::WEEKDAY_LABELS[$date->dayOfWeek].' '.$date->day,
                'is_today' => $isToday,
                'is_past' => $dateString < $today,
                'is_future' => $dateString > $today,
                'items' => $items,
                'preview' => $preview,
                'materialized_rule_ids' => $materializedRuleIds,
                'load' => [
                    'items' => count($items) + count($preview),
                    'minutes' => collect($items)->sum(fn (array $item): int => (int) ($item['duration_min'] ?? 0))
                        + collect($preview)->sum(fn (array $rule): int => (int) ($rule['duration_min'] ?? 0)),
                ],
            ];
        }

        return $days;
    }

    /**
     * Reglas activas agrupadas por weekday (0 = domingo), conservando el orden
     * de `position`/`id` de la consulta original.
     *
     * @param  Collection<int, PlanRule>  $allRules
     * @return Collection<int, Collection<int, PlanRule>>
     */
    private function activeRulesByWeekday(Collection $allRules): Collection
    {
        $byWeekday = collect(range(0, 6))
            ->mapWithKeys(fn (int $weekday): array => [$weekday => collect()]);

        foreach ($allRules as $rule) {
            if (! $rule->active) {
                continue;
            }

            foreach ($rule->weekdays ?? [] as $weekday) {
                $group = $byWeekday->get((int) $weekday);

                if ($group !== null) {
                    $group->push($rule);
                }
            }
        }

        return $byWeekday;
    }

    /**
     * Fechas de la semana en que aparece cada tarea del pool. Una consulta con
     * el día precargado; el resultado va único y ordenado por tarea.
     *
     * Una ocurrencia `released` (salteada o liberada) ocupa su fecha pero no
     * está programada: contarla pintaba "Programada", bloqueaba volver a
     * planificarla y deshabilitaba el día en "Mover a…".
     *
     * @param  array<int, int>  $taskIds
     * @return Collection<int, array<int, string>>
     */
    private function scheduledDatesByTask(
        int $userId,
        array $taskIds,
        CarbonImmutable $weekStart,
        CarbonImmutable $weekEnd,
    ): Collection {
        if ($taskIds === []) {
            return collect();
        }

        return DayItem::query()
            ->whereIn('task_id', $taskIds)
            ->where('state', '!=', 'released')
            ->whereHas('day', fn ($query) => $query
                ->where('user_id', $userId)
                ->whereDate('date', '>=', $weekStart->toDateString())
                ->whereDate('date', '<=', $weekEnd->toDateString()))
            ->with('day:id,date')
            ->get(['id', 'task_id', 'day_id'])
            ->groupBy('task_id')
            ->map(fn (Collection $items): array => $items
                ->map(fn (DayItem $item): string => $item->day->date->toDateString())
                ->unique()
                ->sort()
                ->values()
                ->all());
    }

    /**
     * Forma de `PlanDayService::preview` reutilizando el mapeo de `rulePayload`
     * para no duplicar la tarea, la obra ni los tiempos.
     *
     * @return array<string, mixed>
     */
    private function previewRulePayload(PlanRule $rule): array
    {
        $payload = $this->rulePayload($rule);

        return [
            'rule_id' => $payload['id'],
            'title' => $payload['title'],
            'kind' => $payload['kind'],
            'anchor' => $payload['anchor'],
            'after_rule_id' => $payload['after_rule_id'],
            'start_time' => $payload['start_time'],
            'duration_min' => $payload['duration_min'],
            'position' => $payload['position'],
            'task' => $payload['task'],
            'media' => $payload['media'],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function rulePayload(PlanRule $rule): array
    {
        return [
            'id' => $rule->id,
            'title' => $rule->title,
            'kind' => $rule->kind,
            'weekdays' => $rule->weekdays ?? [],
            'anchor' => $rule->anchor,
            'after_rule_id' => $rule->after_rule_id,
            'start_time' => $rule->start_time,
            'duration_min' => $rule->duration_min,
            'position' => $rule->position,
            'active' => $rule->active,
            'task' => $rule->task ? [
                'id' => $rule->task->id,
                'title' => $rule->task->title,
            ] : null,
            'media' => $rule->mediaEntry ? [
                'id' => $rule->mediaEntry->id,
                'title' => $rule->mediaEntry->title,
                'type' => $rule->mediaEntry->type?->value,
                'cover_url' => $rule->mediaEntry->cover_url,
                'progress_current' => $rule->mediaEntry->progress_current,
                'progress_total' => $rule->mediaEntry->progress_total,
                'progress_unit' => $rule->mediaEntry->progress_unit?->value,
            ] : null,
        ];
    }

    public function store(Request $request)
    {
        $data = $request->validate(['tarea_id' => ['required', 'exists:project_tasks,id']]);
        $task = ProjectTask::where('id', $data['tarea_id'])->where('user_id', $request->user()->id)->firstOrFail();
        $task->update(['in_week' => true]);

        return back()->with('success', __('today.flash.added_to_pool'));
    }

    public function destroy(Request $request, ProjectTask $task)
    {
        abort_if($task->user_id !== $request->user()->id, 403);
        $task->update(['in_week' => false]);

        return back()->with('success', __('today.flash.removed_from_pool'));
    }

    public function search(Request $request, TaskFilterService $taskFilters)
    {
        $userId = $request->user()->id;
        $filters = $taskFilters->resolve($request, 'week');
        $q = $request->get('q', '');
        $q = is_string($q) ? trim($q) : '';

        $tasks = ProjectTask::where('user_id', $userId)
            ->notArchived()
            ->notDone()
            ->where('in_week', false)
            ->applyFilters($filters)
            ->when($q !== '', function ($query) use ($q): void {
                // `%` y `_` escritos por el usuario son literales, no comodines.
                // `LOWER(...) LIKE` es insensible a mayúsculas en SQLite y
                // Postgres, a diferencia del `LIKE` sin `LOWER`.
                $term = '%'.mb_strtolower(addcslashes($q, '%_\\')).'%';

                $query->whereRaw("LOWER(title) LIKE ? ESCAPE '\\'", [$term]);
            })
            ->with('project:id,name,color')
            ->orderByDesc('created_at')
            ->limit(20)
            ->get(['id', 'title', 'project_id']);

        return response()->json($tasks);
    }

    /**
     * Buscador de tareas para vincular a una regla o a un ítem del día.
     * Incluye las que ya están en el pool y no aplica los filtros de la
     * bandeja: buscar para vincular no es filtrar la semana.
     */
    public function tasks(Request $request): JsonResponse
    {
        $userId = $request->user()->id;
        $q = $request->query('q');
        $q = is_string($q) ? trim($q) : '';

        $tasks = ProjectTask::where('user_id', $userId)
            ->notDone()
            ->notArchived()
            ->when($q !== '', function ($query) use ($q): void {
                // Un `%` o `_` escrito por el usuario es literal, no comodín.
                // `LOWER(...) LIKE` mantiene el filtro insensible a mayúsculas
                // tanto en Postgres como en SQLite.
                $term = '%'.mb_strtolower(addcslashes($q, '%_\\')).'%';

                $query->whereRaw("LOWER(title) LIKE ? ESCAPE '\\'", [$term]);
            })
            ->with('project:id,name,color')
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->limit(20)
            ->get(['id', 'title', 'project_id'])
            ->map(fn (ProjectTask $task): array => [
                'id' => $task->id,
                'title' => $task->title,
                'project' => $task->project === null ? null : [
                    'id' => $task->project->id,
                    'name' => $task->project->name,
                    'color' => $task->project->color,
                ],
            ])
            ->all();

        return response()->json($tasks);
    }

    /**
     * Tamaño de página de candidatas: clamp 20..100 con default 20; nunca se persiste.
     */
    private function resolveLimit(Request $request): int
    {
        return max(20, min(100, (int) $request->get('limit', 20)));
    }
}
