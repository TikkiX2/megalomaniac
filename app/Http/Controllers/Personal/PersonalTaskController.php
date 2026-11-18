<?php

namespace App\Http\Controllers\Personal;

use App\Http\Controllers\Controller;
use App\Http\Requests\Personal\StorePersonalTaskRequest;
use App\Http\Requests\Personal\UpdatePersonalTaskRequest;
use App\Models\Project;
use App\Models\ProjectTask;
use App\Models\TaskSavedView;
use App\Services\TaskBoardColumnService;
use App\Services\Today\TaskFilterService;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

class PersonalTaskController extends Controller
{
    public function index(Request $request)
    {
        $query = ProjectTask::query()
            ->where('user_id', $request->user()->id)
            ->where('is_archived', false)
            ->where(function ($scope) {
                $scope->whereNull('project_id')
                    ->orWhereHas('project', fn ($project) => $project->where('type', 'personal'));
            })
            ->with(['project', 'properties'])
            ->when($request->project_id, fn ($q, $v) => $q->where('project_id', $v))
            ->when($request->status, fn ($q, $v) => $q->where('status', $v))
            ->when($request->priority, fn ($q, $v) => $q->where('priority', $v))
            ->when($request->search, fn ($q, $v) => $q->where('title', 'like', "%{$v}%"))
            ->when($request->due_from, fn ($q, $v) => $q->where('due_date', '>=', $v))
            ->when($request->due_to, fn ($q, $v) => $q->where('due_date', '<=', $v))
            ->when($request->tags, function ($q, $v) {
                $tags = is_array($v) ? $v : explode(',', $v);
                foreach ($tags as $tag) {
                    $q->where('tags', 'like', "%{$tag}%");
                }
            });

        // Sorting
        $sortField = $request->get('sort', 'sort_order');
        $sortDirection = $request->get('direction', 'asc');
        $allowedSorts = ['title', 'status', 'priority', 'due_date', 'start_date', 'sort_order', 'created_at'];
        if (in_array($sortField, $allowedSorts)) {
            $query->orderBy($sortField, $sortDirection === 'desc' ? 'desc' : 'asc');
        }
        $query->orderBy('created_at', 'desc');

        $tasks = $query->paginate(50)->withQueryString();

        $projects = Project::where('user_id', $request->user()->id)
            ->where('type', 'personal')
            ->withCount('tasks')
            ->orderBy('sort_order')
            ->get()
            ->each(fn ($p) => $p->append('progress'));

        $savedViews = TaskSavedView::where('user_id', $request->user()->id)
            ->whereNotIn('view_type', array_values(TaskFilterService::VIEW_TYPES))
            ->orderBy('name')
            ->get();

        $projectFilter = $request->project_id
            ? Project::where('id', $request->project_id)->where('user_id', $request->user()->id)->first()
            : null;

        return Inertia::render('personal/tasks/Index', [
            'tasks' => $tasks,
            'projects' => $projects,
            'savedViews' => $savedViews,
            'boardColumns' => TaskBoardColumnService::columnsFor($projectFilter, $request->user())->values(),
            'filters' => $request->only(['project_id', 'status', 'priority', 'search', 'due_from', 'due_to', 'tags', 'sort', 'direction']),
        ]);
    }

    public function store(StorePersonalTaskRequest $request)
    {
        $validated = $request->validated();
        $validated['user_id'] = $request->user()->id;

        // Handle project_id nullability - if provided, verify it belongs to user and is personal
        $project = null;
        if (! empty($validated['project_id'])) {
            $project = Project::where('id', $validated['project_id'])
                ->where('user_id', $request->user()->id)
                ->where('type', 'personal')
                ->firstOrFail();
        }

        if (empty($validated['status'])) {
            $validated['status'] = TaskBoardColumnService::firstStatusKey($project, $request->user());
        }

        $column = TaskBoardColumnService::ensureColumnForScope($project, $request->user(), $validated['status']);

        if (! $column) {
            throw ValidationException::withMessages([
                'status' => 'La columna seleccionada no existe en este tablero.',
            ]);
        }

        $validated['is_done'] = $column->is_done;

        $properties = $validated['properties'] ?? null;
        unset($validated['properties']);

        // Normalize empty strings
        if (isset($validated['description']) && is_string($validated['description']) && trim($validated['description']) === '') {
            $validated['description'] = null;
        }

        $task = ProjectTask::create($validated);

        if ($properties) {
            foreach ($properties as $prop) {
                $task->properties()->create([
                    'key' => $prop['key'],
                    'type' => $prop['type'],
                    'value_text' => $prop['value_text'] ?? $prop['value'] ?? null,
                    'value_number' => $prop['value_number'] ?? (is_numeric($prop['value'] ?? null) ? $prop['value'] : null),
                    'value_date' => $prop['value_date'] ?? null,
                    'value_json' => $prop['value_json'] ?? (is_array($prop['value'] ?? null) ? $prop['value'] : null),
                ]);
            }
        }

        return back()->with('success', 'Tarea creada.');
    }

    public function show(ProjectTask $task)
    {
        abort_if($task->user_id !== auth()->id(), 403);

        $task->load(['project', 'properties']);

        $projects = Project::where('user_id', auth()->id())->where('type', 'personal')->get();

        return Inertia::render('personal/tasks/Show', [
            'task' => $task,
            'projects' => $projects,
            'boardColumns' => TaskBoardColumnService::columnsFor($task->project, auth()->user())->values(),
        ]);
    }

    public function update(UpdatePersonalTaskRequest $request, ProjectTask $task)
    {
        abort_if($task->user_id !== auth()->id(), 403);

        $validated = $request->validated();

        if (array_key_exists('project_id', $validated) && $validated['project_id'] !== null) {
            $project = Project::find($validated['project_id']);

            if (! $project || $project->user_id !== $request->user()->id || $project->type !== 'personal') {
                abort(403);
            }
        }

        if (isset($validated['description']) && is_string($validated['description']) && trim($validated['description']) === '') {
            $validated['description'] = null;
        }

        if (array_key_exists('status', $validated)) {
            $column = TaskBoardColumnService::ensureColumnForScope($task->project, $request->user(), $validated['status']);

            if (! $column) {
                throw ValidationException::withMessages([
                    'status' => 'La columna seleccionada no existe en este tablero.',
                ]);
            }

            $validated['is_done'] = $column->is_done;
        }

        $task->update($validated);

        if ($request->expectsJson()) {
            return response()->json(['task' => $task->fresh()->load('properties')]);
        }

        return back()->with('success', 'Tarea actualizada.');
    }

    public function destroy(ProjectTask $task)
    {
        abort_if($task->user_id !== auth()->id(), 403);

        $task->delete();

        return back()->with('success', 'Tarea eliminada.');
    }

    public function move(Request $request, ProjectTask $task)
    {
        abort_if($task->user_id !== auth()->id(), 403);

        $validated = $request->validate([
            'status' => ['required', 'string', 'max:50'],
            'sort_order' => ['nullable', 'integer'],
            'project_id' => ['nullable', 'exists:projects,id'],
            'ordered_ids' => ['sometimes', 'array'],
            'ordered_ids.*' => ['integer'],
        ]);

        if (array_key_exists('project_id', $validated) && $validated['project_id'] !== null) {
            $project = Project::where('id', $validated['project_id'])
                ->where('user_id', $request->user()->id)
                ->firstOrFail();

            if ($project->type !== 'personal') {
                abort(403);
            }
        } else {
            $project = $task->project;
        }

        $column = TaskBoardColumnService::ensureColumnForScope($project, $request->user(), $validated['status']);

        if (! $column) {
            throw ValidationException::withMessages([
                'status' => 'La columna seleccionada no existe en este tablero.',
            ]);
        }

        DB::transaction(function () use ($task, $validated, $column) {
            $task->update([
                ...Arr::only($validated, ['status', 'sort_order', 'project_id']),
                'is_done' => $column->is_done,
            ]);

            foreach ($validated['ordered_ids'] ?? [] as $index => $id) {
                ProjectTask::where('user_id', $task->user_id)
                    ->whereKey($id)
                    ->update(['sort_order' => $index]);
            }
        });

        if ($request->expectsJson()) {
            return response()->json(['success' => true]);
        }

        return back()->with('success', 'Tarea movida.');
    }
}
