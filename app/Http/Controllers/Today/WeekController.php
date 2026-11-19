<?php

namespace App\Http\Controllers\Today;

use App\Http\Controllers\Controller;
use App\Models\PlanRule;
use App\Models\ProjectTask;
use App\Services\Today\TaskFilterService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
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

    public function index(Request $request, TaskFilterService $taskFilters)
    {
        $userId = $request->user()->id;
        $filters = $taskFilters->resolve($request, 'week');
        $limit = $this->resolveLimit($request);
        $options = $taskFilters->options($userId);

        $pool = ProjectTask::where('user_id', $userId)
            ->inWeek()
            ->notDone()
            ->notArchived()
            ->applyFilters($filters)
            ->with('project:id,name,color')
            ->orderBy('sort_order')
            ->get(['id', 'title', 'project_id']);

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

        $rules = PlanRule::where('user_id', $userId)
            ->with([
                'task:id,title',
                'mediaEntry:id,title,type,cover_url,progress_current,progress_total,progress_unit',
            ])
            ->orderBy('position')
            ->orderBy('id')
            ->get()
            ->map(fn (PlanRule $rule): array => $this->rulePayload($rule));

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
            'overloaded' => $pool->count() > 7,
            'candidates' => $candidates,
            'projects' => $options['projects'],
            'availableTags' => $options['tags'],
            'filters' => $filters,
            'limit' => $limit,
            'hasMoreCandidates' => $hasMoreCandidates,
            'weekdays' => $weekdays,
            'rules' => $rules->values()->all(),
        ]);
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

        return back()->with('success', 'Agregada al pool.');
    }

    public function destroy(Request $request, ProjectTask $task)
    {
        abort_if($task->user_id !== $request->user()->id, 403);
        $task->update(['in_week' => false]);

        return back()->with('success', 'Sacada del pool.');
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
