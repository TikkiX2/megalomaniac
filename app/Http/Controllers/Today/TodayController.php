<?php

namespace App\Http\Controllers\Today;

use App\Http\Controllers\Controller;
use App\Models\MealLog;
use App\Models\Routine;
use App\Models\Supplement;
use App\Models\Workout;
use App\Services\Today\DayPayloadService;
use App\Services\Today\PlanDayService;
use Illuminate\Http\Request;
use Inertia\Inertia;

class TodayController extends Controller
{
    public function index(Request $request, PlanDayService $planDayService, DayPayloadService $dayPayload)
    {
        $user = $request->user();
        $userId = $user->id;
        $timezone = $user->localTimezone();
        $date = now($timezone)->toDateString();

        $day = $planDayService->ensure($user, $date);

        $routine = Routine::where('user_id', $userId)
            ->where('scheduled_date', now($timezone)->format('l'))
            ->first();

        return Inertia::render('fitness/dashboard', array_merge(
            $this->dashboardProps($userId, $timezone),
            [
                'date' => $date,
                'day' => $dayPayload->for($day),
                'routine' => $routine ? ['id' => $routine->id, 'name' => $routine->name, 'focus' => $routine->focus] : null,
            ]
        ));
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
