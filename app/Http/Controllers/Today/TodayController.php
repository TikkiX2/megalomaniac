<?php

namespace App\Http\Controllers\Today;

use App\Http\Controllers\Controller;
use App\Models\Day;
use App\Models\DayItem;
use App\Models\MealLog;
use App\Models\Routine;
use App\Models\Supplement;
use App\Models\Workout;
use App\Services\Today\PlanDayService;
use Illuminate\Http\Request;
use Inertia\Inertia;

class TodayController extends Controller
{
    public function index(Request $request, PlanDayService $planDayService)
    {
        $user = $request->user();
        $userId = $user->id;
        $timezone = $user->localTimezone();
        $date = now($timezone)->toDateString();

        $day = $planDayService->ensure($user, $date)->load([
            'items.task:id,title,project_id',
            'items.task.project:id,name,color',
            'items.mediaEntry:id,title,type,cover_url,progress_current,progress_total,progress_unit',
        ]);

        $routine = Routine::where('user_id', $userId)
            ->where('scheduled_date', now($timezone)->format('l'))
            ->first();

        return Inertia::render('fitness/dashboard', array_merge(
            $this->dashboardProps($userId, $timezone),
            [
                'date' => $date,
                'day' => $this->dayPayload($day),
                'routine' => $routine ? ['id' => $routine->id, 'name' => $routine->name, 'focus' => $routine->focus] : null,
            ]
        ));
    }

    /**
     * @return array{id: int, date: string, items: array<int, array<string, mixed>>}
     */
    private function dayPayload(Day $day): array
    {
        return [
            'id' => $day->id,
            'date' => $day->date->toDateString(),
            'items' => $day->items->map(fn (DayItem $item): array => [
                'id' => $item->id,
                'title' => $item->title,
                'kind' => $item->kind,
                'anchor' => $item->anchor,
                'position' => $item->position,
                'state' => $item->state,
                'closing_note' => $item->closing_note,
                'done_at' => $item->done_at?->toIso8601String(),
                'rule_id' => $item->rule_id,
                'after_item_id' => $item->after_item_id,
                'start_time' => $item->start_time,
                'duration_min' => $item->duration_min,
                'progress_awarded' => $item->progress_awarded,
                'task' => $item->task ? [
                    'id' => $item->task->id,
                    'title' => $item->task->title,
                ] : null,
                'project' => $item->task?->project ? [
                    'id' => $item->task->project->id,
                    'name' => $item->task->project->name,
                    'color' => $item->task->project->color,
                ] : null,
                'media' => $item->mediaEntry ? [
                    'id' => $item->mediaEntry->id,
                    'title' => $item->mediaEntry->title,
                    'type' => $item->mediaEntry->type?->value,
                    'cover_url' => $item->mediaEntry->cover_url,
                    'progress_current' => $item->mediaEntry->progress_current,
                    'progress_total' => $item->mediaEntry->progress_total,
                    'progress_unit' => $item->mediaEntry->progress_unit?->value,
                ] : null,
            ])->values()->all(),
        ];
    }

    /**
     * Props que consume resources/js/pages/fitness/dashboard.tsx,
     * recuperados del closure original del dashboard (commit f97d459).
     *
     * @return array<string, mixed>
     */
    private function dashboardProps(int $userId, string $timezone): array
    {
        $mealLogsToday = MealLog::with('items')
            ->where('user_id', $userId)
            ->whereDate('date', now($timezone)->toDateString())
            ->get();

        $caloriesToday = $mealLogsToday->sum(fn ($log) => $log->total_calories ?? 0);
        $macrosToday = ['protein' => 0, 'carbs' => 0, 'fats' => 0];
        foreach ($mealLogsToday as $log) {
            $macros = $log->total_macros ?? ['protein' => 0, 'carbs' => 0, 'fats' => 0];
            $macrosToday['protein'] += (float) ($macros['protein'] ?? 0);
            $macrosToday['carbs'] += (float) ($macros['carbs'] ?? 0);
            $macrosToday['fats'] += (float) ($macros['fats'] ?? 0);
        }

        return [
            'workoutCount' => Workout::where('user_id', $userId)->count(),
            'recentWorkouts' => Workout::with('routine')
                ->where('user_id', $userId)
                ->orderByDesc('started_at')
                ->limit(5)
                ->get(),
            'caloriesToday' => $caloriesToday,
            'macrosToday' => $macrosToday,
            'goals' => ['calories' => 2400, 'protein' => 180, 'carbs' => 250, 'fats' => 70],
            'lowStockSupplements' => Supplement::where('user_id', $userId)->get()->filter->is_low_stock->values(),
        ];
    }
}
