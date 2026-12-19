<?php

namespace App\Http\Controllers\Today;

use App\Http\Controllers\Controller;
use App\Http\Requests\Today\ScheduleDayItemRequest;
use App\Http\Requests\Today\StoreDayItemRequest;
use App\Http\Requests\Today\UpdateDayItemRequest;
use App\Models\DayItem;
use App\Models\MediaEntry;
use App\Models\ProjectTask;
use App\Services\Today\PlanDayService;
use App\Services\Today\PlanItemService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class DayItemController extends Controller
{
    public function store(
        StoreDayItemRequest $request,
        PlanDayService $planDayService,
        PlanItemService $itemService,
    ) {
        $user = $request->user();
        $data = $request->validated();

        $day = $planDayService->ensure($user, $data['date']);
        abort_if($day->user_id !== $user->id, 403);

        $afterItemId = $data['after_item_id'] ?? null;

        if ($afterItemId !== null) {
            $itemService->validateChain($day, (int) $afterItemId);
        }

        $kind = $data['kind'];
        $title = $data['title'] ?? null;

        if ($kind === 'task') {
            $title = ProjectTask::find($data['task_id'])?->title;
        } elseif ($kind === 'media') {
            $title = MediaEntry::find($data['media_entry_id'])?->title;
        }

        $position = $data['position'] ?? ((int) DayItem::where('day_id', $day->id)->max('position') + 1);

        $day->items()->create([
            'task_id' => $kind === 'task' ? $data['task_id'] : null,
            'media_entry_id' => $kind === 'media' ? $data['media_entry_id'] : null,
            'after_item_id' => $afterItemId,
            'title' => $title,
            'kind' => $kind,
            'anchor' => $afterItemId !== null ? 'no_anchor' : ($data['anchor'] ?? 'no_anchor'),
            'position' => $position,
            'state' => 'pending',
            'start_time' => $data['start_time'] ?? null,
            'duration_min' => $data['duration_min'] ?? null,
            'progress_awarded' => 0,
        ]);

        return back()->with('success', __('today.flash.added'));
    }

    public function update(
        UpdateDayItemRequest $request,
        DayItem $item,
        PlanItemService $itemService,
    ) {
        abort_if($item->day->user_id !== $request->user()->id, 403);

        $data = $request->validated();

        // La regla y la ocurrencia se escriben juntas: si una falla, la otra no
        // queda con datos a medias.
        DB::transaction(function () use ($item, $data, $itemService): void {
            if (array_key_exists('after_item_id', $data)) {
                $itemService->validateChain(
                    $item->day,
                    $data['after_item_id'] === null ? null : (int) $data['after_item_id'],
                    $item->id,
                );
            }

            $attributes = [];

            foreach (['title', 'closing_note', 'start_time', 'duration_min', 'after_item_id', 'anchor'] as $key) {
                if (array_key_exists($key, $data)) {
                    $attributes[$key] = $data[$key];
                }
            }

            if (($data['apply_to_rule'] ?? false) === true) {
                $itemService->applyToRule($item, $attributes);
            }

            $effectiveAfterItemId = array_key_exists('after_item_id', $attributes)
                ? $attributes['after_item_id']
                : $item->after_item_id;

            if ($effectiveAfterItemId !== null) {
                $attributes['anchor'] = 'no_anchor';
            }

            if (array_key_exists('state', $data)) {
                $attributes['state'] = $data['state'];
                $attributes['done_at'] = $data['state'] === 'done' ? now() : null;
            }

            if ($attributes !== []) {
                $item->update($attributes);
            }

            // Un solo toque: completar la ocurrencia acredita el avance en la
            // obra vinculada. Desmarcar no resta y el servicio evita doble
            // crédito.
            if (($attributes['state'] ?? null) === 'done') {
                $itemService->awardMediaProgress($item);
            }
        });

        return back()->with('success', __('today.flash.updated'));
    }

    public function destroy(Request $request, DayItem $item)
    {
        abort_if($item->day->user_id !== $request->user()->id, 403);
        abort_if($item->rule_id !== null, 422, __('today.errors.rule_occurrences_skipped'));

        $item->delete();

        return back()->with('success', __('today.flash.removed_item'));
    }

    public function skip(Request $request, DayItem $item)
    {
        abort_if($item->day->user_id !== $request->user()->id, 403);
        $item->update(['state' => 'released', 'done_at' => null]);

        return back()->with('success', __('today.flash.released'));
    }

    public function restore(Request $request, DayItem $item)
    {
        abort_if($item->day->user_id !== $request->user()->id, 403);
        $item->update(['state' => 'pending', 'done_at' => null]);

        return back()->with('success', __('today.flash.restored_item'));
    }

    public function move(Request $request, DayItem $item, PlanItemService $itemService)
    {
        abort_if($item->day->user_id !== $request->user()->id, 403);

        $data = $request->validate([
            'direction' => ['required', 'in:up,down'],
        ]);

        $itemService->move($item, $data['direction']);

        return back()->with('success', __('today.flash.reordered'));
    }

    /**
     * Arrastra un ítem a otro día o a otro grupo de su mismo día.
     */
    public function schedule(
        ScheduleDayItemRequest $request,
        DayItem $item,
        PlanDayService $planDayService,
        PlanItemService $itemService,
    ) {
        $user = $request->user();
        $data = $request->validated();

        // El día destino solo se crea cuando el movimiento es viable: una
        // ocurrencia de regla no cambia de día (se edita en la plantilla o se
        // saltea) y `ensure()` la duplicaría al materializarla allí.
        if ($item->rule_id !== null && $item->day->date->toDateString() !== $data['date']) {
            throw ValidationException::withMessages([
                'date' => __('today.errors.rule_cross_day'),
            ]);
        }

        $day = $planDayService->ensure($user, $data['date']);

        $scheduled = $itemService->schedule(
            $item,
            $day,
            $data['anchor'],
            isset($data['position']) ? (int) $data['position'] : null,
        );

        return response()->json([
            'ok' => true,
            'item' => [
                'id' => $scheduled->id,
                'date' => $day->date->toDateString(),
                'anchor' => $scheduled->anchor,
                'position' => $scheduled->position,
            ],
        ]);
    }
}
