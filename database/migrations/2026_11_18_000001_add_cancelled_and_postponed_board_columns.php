<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /** @var array<int, array{key: string, label: string, color: string}> */
    private array $columns = [
        ['key' => 'Cancelled', 'label' => 'Cancelado', 'color' => 'rose'],
        ['key' => 'Postponed', 'label' => 'Pospuesto', 'color' => 'violet'],
    ];

    public function up(): void
    {
        $now = now();

        $scopes = DB::table('task_board_columns')
            ->select('user_id', 'project_id')
            ->distinct()
            ->get();

        foreach ($scopes as $scope) {
            $scopeQuery = DB::table('task_board_columns')
                ->where('user_id', $scope->user_id)
                ->when(
                    $scope->project_id !== null,
                    fn ($query) => $query->where('project_id', $scope->project_id),
                    fn ($query) => $query->whereNull('project_id'),
                );

            $existing = (clone $scopeQuery)->pluck('key')->all();
            $sortOrder = (int) (clone $scopeQuery)->max('sort_order') + 1;

            foreach ($this->columns as $column) {
                if (in_array($column['key'], $existing, true)) {
                    continue;
                }

                DB::table('task_board_columns')->insert([
                    'user_id' => $scope->user_id,
                    'project_id' => $scope->project_id,
                    'key' => $column['key'],
                    'label' => $column['label'],
                    'color' => $column['color'],
                    'sort_order' => $sortOrder++,
                    'is_done' => true,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
            }
        }
    }

    public function down(): void
    {
        $tasks = DB::table('project_tasks')
            ->whereIn('status', ['Cancelled', 'Postponed'])
            ->get(['id', 'user_id', 'project_id']);

        foreach ($tasks as $task) {
            $doneKey = 'Done';

            if ($task->project_id !== null) {
                $doneKey = DB::table('task_board_columns')
                    ->where('project_id', $task->project_id)
                    ->where('is_done', true)
                    ->whereNotIn('key', ['Cancelled', 'Postponed'])
                    ->orderBy('sort_order')
                    ->value('key') ?? 'Done';
            } elseif ($task->user_id !== null) {
                $doneKey = DB::table('task_board_columns')
                    ->where('user_id', $task->user_id)
                    ->whereNull('project_id')
                    ->where('is_done', true)
                    ->whereNotIn('key', ['Cancelled', 'Postponed'])
                    ->orderBy('sort_order')
                    ->value('key') ?? 'Done';
            }

            DB::table('project_tasks')->where('id', $task->id)->update([
                'status' => $doneKey,
                'is_done' => true,
            ]);
        }

        DB::table('task_board_columns')
            ->whereIn('key', ['Cancelled', 'Postponed'])
            ->delete();
    }
};
