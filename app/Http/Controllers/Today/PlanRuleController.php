<?php

namespace App\Http\Controllers\Today;

use App\Http\Controllers\Controller;
use App\Http\Requests\Today\StorePlanRuleRequest;
use App\Http\Requests\Today\UpdatePlanRuleRequest;
use App\Models\PlanRule;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

/**
 * Patrón semanal: cada regla describe qué se repite y en qué días. Nunca se
 * borra una regla (las ocurrencias pasadas quedarían huérfanas): se desactiva.
 */
class PlanRuleController extends Controller
{
    public function store(StorePlanRuleRequest $request): RedirectResponse
    {
        $data = $request->validated();
        $kind = $data['kind'];
        $taskId = $data['task_id'] ?? null;
        $mediaEntryId = $data['media_entry_id'] ?? null;
        $afterRuleId = $data['after_rule_id'] ?? null;

        $linkErrors = PlanRule::linkErrors($kind, $taskId, $mediaEntryId);

        if ($linkErrors !== []) {
            throw ValidationException::withMessages($linkErrors);
        }

        PlanRule::create([
            'user_id' => $request->user()->id,
            'title' => $data['title'],
            'kind' => $kind,
            'task_id' => $taskId,
            'media_entry_id' => $mediaEntryId,
            'weekdays' => $this->weekdays($data['weekdays']),
            'anchor' => $afterRuleId !== null ? 'no_anchor' : ($data['anchor'] ?? 'no_anchor'),
            'after_rule_id' => $afterRuleId,
            'start_time' => $data['start_time'] ?? null,
            'duration_min' => $data['duration_min'] ?? null,
            'position' => $data['position'] ?? 0,
            'active' => $data['active'] ?? true,
        ]);

        return back()->with('success', __('today.flash.rule_created'));
    }

    public function update(UpdatePlanRuleRequest $request, PlanRule $rule): RedirectResponse
    {
        abort_if($rule->user_id !== $request->user()->id, 404);

        $data = $request->validated();
        $kind = $data['kind'] ?? $rule->kind;
        $taskId = array_key_exists('task_id', $data) ? $data['task_id'] : $rule->task_id;
        $mediaEntryId = array_key_exists('media_entry_id', $data) ? $data['media_entry_id'] : $rule->media_entry_id;
        $afterRuleId = array_key_exists('after_rule_id', $data) ? $data['after_rule_id'] : $rule->after_rule_id;

        // Si el payload cambia el tipo o el enlace sin aportar (o limpiar) el
        // correcto, se responde por el campo exacto; nunca se descarta mudo.
        // Si no toca el vínculo, la regla puede editarse aunque su enlace haya
        // desaparecido por `nullOnDelete`.
        $touchesLink = array_key_exists('kind', $data)
            || array_key_exists('task_id', $data)
            || array_key_exists('media_entry_id', $data);

        if ($touchesLink) {
            $linkErrors = PlanRule::linkErrors($kind, $taskId, $mediaEntryId);

            if ($linkErrors !== []) {
                throw ValidationException::withMessages($linkErrors);
            }
        }

        $attributes = [
            'task_id' => $taskId,
            'media_entry_id' => $mediaEntryId,
        ];

        foreach (['title', 'kind', 'weekdays', 'start_time', 'duration_min', 'position', 'active'] as $key) {
            if (array_key_exists($key, $data)) {
                $attributes[$key] = $data[$key];
            }
        }

        if (array_key_exists('weekdays', $data)) {
            $attributes['weekdays'] = $this->weekdays($data['weekdays']);
        }

        if (array_key_exists('after_rule_id', $data)) {
            $attributes['after_rule_id'] = $afterRuleId;
        }

        // Una regla encadenada se ubica por su predecesora, no por ancla.
        $attributes['anchor'] = $afterRuleId !== null
            ? 'no_anchor'
            : ($data['anchor'] ?? $rule->anchor ?? 'no_anchor');

        $rule->update($attributes);

        return back()->with('success', __('today.flash.rule_updated'));
    }

    public function destroy(Request $request, PlanRule $rule): RedirectResponse
    {
        abort_if($rule->user_id !== $request->user()->id, 404);

        $rule->update(['active' => false]);

        return back()->with('success', __('today.flash.rule_deactivated'));
    }

    public function toggle(Request $request, PlanRule $rule): RedirectResponse
    {
        abort_if($rule->user_id !== $request->user()->id, 404);

        $active = ! $rule->active;
        $rule->update(['active' => $active]);

        return back()->with('success', __($active ? 'today.flash.rule_activated' : 'today.flash.rule_deactivated'));
    }

    /**
     * Los días llegan como texto desde un formulario HTML; el modelo exige
     * enteros ordenados y sin repetir.
     *
     * @param  array<int, int|string>  $weekdays
     * @return array<int, int>
     */
    private function weekdays(array $weekdays): array
    {
        $normalized = array_values(array_unique(array_map('intval', $weekdays)));
        sort($normalized);

        return $normalized;
    }
}
