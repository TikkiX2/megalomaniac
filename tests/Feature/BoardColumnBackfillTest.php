<?php

use App\Models\Project;
use App\Models\ProjectTask;
use App\Models\TaskBoardColumn;
use App\Models\User;
use App\Services\TaskBoardColumnService;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->migration = require database_path('migrations/2026_11_18_000001_add_cancelled_and_postponed_board_columns.php');
});

it('backfills the new columns into existing scopes without duplicating them', function () {
    $user = User::factory()->create();
    $project = Project::factory()->create(['user_id' => $user->id, 'type' => 'personal']);
    TaskBoardColumnService::defaultColumnsFor($user);

    TaskBoardColumn::whereIn('key', ['Cancelled', 'Postponed'])->delete();

    $doneOrder = TaskBoardColumn::where('key', 'Done')->where('project_id', $project->id)->value('sort_order');

    $this->migration->up();
    $this->migration->up();

    $projectColumns = $project->boardColumns()->get();

    expect($projectColumns->pluck('key')->all())->toBe(['Pending', 'In Progress', 'Done', 'Cancelled', 'Postponed'])
        ->and($projectColumns->whereIn('key', ['Cancelled', 'Postponed'])->every(fn ($column) => $column->is_done))->toBeTrue()
        ->and($projectColumns->firstWhere('key', 'Cancelled')->sort_order)->toBeGreaterThan($doneOrder)
        ->and(TaskBoardColumn::where('user_id', $user->id)->whereNull('project_id')->whereIn('key', ['Cancelled', 'Postponed'])->count())->toBe(2);
});

it('moves tasks from the removed columns to Done on rollback', function () {
    $user = User::factory()->create();
    $project = Project::factory()->create(['user_id' => $user->id, 'type' => 'personal']);

    $task = ProjectTask::factory()->create([
        'user_id' => $user->id,
        'project_id' => $project->id,
        'status' => 'Postponed',
        'is_done' => true,
    ]);

    $this->migration->down();

    expect($task->fresh()->status)->toBe('Done')
        ->and($task->fresh()->is_done)->toBeTrue()
        ->and(TaskBoardColumn::whereIn('key', ['Cancelled', 'Postponed'])->exists())->toBeFalse();
});

it('appends the new columns after custom columns without reordering them', function () {
    $user = User::factory()->create();
    $project = Project::factory()->create(['user_id' => $user->id, 'type' => 'personal']);

    TaskBoardColumn::whereIn('key', ['Cancelled', 'Postponed'])->delete();

    $project->boardColumns()->where('key', 'Done')->update(['sort_order' => 0]);
    $project->boardColumns()->where('key', 'In Progress')->update(['sort_order' => 1]);
    $project->boardColumns()->where('key', 'Pending')->update(['sort_order' => 2]);
    TaskBoardColumn::create([
        'user_id' => $user->id,
        'project_id' => $project->id,
        'key' => 'review',
        'label' => 'Revisión',
        'color' => 'sky',
        'sort_order' => 3,
        'is_done' => false,
    ]);

    $this->migration->up();

    expect($project->boardColumns()->pluck('key')->all())
        ->toBe(['Done', 'In Progress', 'Pending', 'review', 'Cancelled', 'Postponed']);
});
