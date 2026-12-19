<?php

namespace App\Http\Controllers\Today;

use App\Http\Controllers\Controller;
use App\Models\Day;
use App\Models\DayItem;
use App\Models\ProjectTask;
use App\Services\Today\DayPayloadService;
use App\Services\Today\PlanDayService;
use App\Services\Today\TaskFilterService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;

class TomorrowController extends Controller
{
    public function show(
        Request $request,
        TaskFilterService $taskFilters,
        PlanDayService $planDayService,
        DayPayloadService $dayPayload,
    ) {
        $userId = $request->user()->id;
        $timezone = $request->user()->localTimezone();
        $target = $this->resolveTarget($request->query('target'), $timezone);
        $now = now($timezone);
        $date = $target === 'today' ? $now->toDateString() : $now->copy()->addDay()->toDateString();
        $yesterday = $now->copy()->subDay()->toDateString();

        $filters = $taskFilters->resolve($request, 'tomorrow');
        $options = $taskFilters->options($userId);

        $pool = ProjectTask::where('user_id', $userId)
            ->inWeek()
            ->notDone()
            ->applyFilters($filters)
            ->with('project:id,name,color')
            ->orderBy('created_at')
            ->orderBy('id')
            ->limit(10)
            ->get(['id', 'title', 'project_id']);

        $pendingYesterday = DayItem::whereHas('day', fn ($q) => $q->where('user_id', $userId)->whereDate('date', $yesterday))
            ->where('state', 'pending')
            ->with('day')
            ->get();

        // Solo los ítems sueltos del día; las ocurrencias de reglas ya vienen
        // en la vista previa calculada, no materializada. Los salteados se
        // incluyen para poder restaurarlos, igual que en Hoy.
        $targetDay = Day::with(['items' => fn ($q) => $q->whereNull('rule_id')])
            ->where('user_id', $userId)
            ->whereDate('date', $date)
            ->first();

        return Inertia::render('today/Tomorrow', [
            'fecha' => $date,
            'target' => $target,
            'pool' => $pool,
            'pendientesAyer' => $pendingYesterday,
            'dia' => $targetDay === null ? null : $dayPayload->for($targetDay),
            'preview' => $planDayService->preview($request->user(), $date),
            'projects' => $options['projects'],
            'availableTags' => $options['tags'],
            'filters' => $filters,
        ]);
    }

    public function putToday(Request $request, DayItem $item): RedirectResponse
    {
        abort_if($item->day->user_id !== $request->user()->id, 403);
        // Mover un ítem ya hecho lo volvería a creditar al marcarlo de nuevo en
        // el día destino: solo viajan los pendientes.
        abort_if($item->state !== 'pending', 422, __('today.errors.only_pending_can_move'));

        $userId = $request->user()->id;
        $today = Day::firstOrCreate([
            'user_id' => $userId,
            'date' => now($request->user()->localTimezone())->toDateString(),
        ]);

        // Fin del tope de 3: el día admite cualquier cantidad de ítems.
        $position = (int) ($today->items()->where('state', '!=', 'released')->max('position') ?? 0) + 1;

        // El ítem se mueve entero: conserva tipo, obra y tiempos. La cadena no
        // viaja entre días (apuntaría a un ítem ajeno al día destino).
        $today->items()->create([
            'task_id' => $item->task_id,
            'media_entry_id' => $item->media_entry_id,
            'after_item_id' => null,
            'title' => $item->title,
            'kind' => $item->kind ?? 'obligation',
            'anchor' => $item->anchor ?? 'no_anchor',
            'position' => $position,
            'state' => 'pending',
            'start_time' => $item->start_time,
            'duration_min' => $item->duration_min,
            'progress_awarded' => 0,
        ]);
        $item->update(['state' => 'released']);

        return back()->with('success', __('today.flash.put_today'));
    }

    /**
     * Resuelve el destino de la planificación: `?target=today|tomorrow` explícito
     * o, sin parámetro, por hora (madrugada 00–05 → hoy, resto → mañana).
     */
    private function resolveTarget(mixed $requested, string $timezone): string
    {
        if (in_array($requested, ['today', 'tomorrow'], true)) {
            return $requested;
        }

        return now($timezone)->hour < 5 ? 'today' : 'tomorrow';
    }
}
