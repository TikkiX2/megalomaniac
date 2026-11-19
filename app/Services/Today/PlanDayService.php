<?php

namespace App\Services\Today;

use App\Models\Day;
use App\Models\DayItem;
use App\Models\PlanRule;
use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class PlanDayService
{
    /**
     * Devuelve (creando si falta) el día del usuario y materializa las reglas del
     * weekday sobre él. Solo materializa fechas de hoy o pasadas según la zona
     * horaria del usuario.
     */
    public function ensure(User $user, string $date): Day
    {
        $normalized = Carbon::parse($date)->toDateString();

        return DB::transaction(function () use ($user, $normalized): Day {
            $day = Day::query()
                ->where('user_id', $user->id)
                ->whereDate('date', $normalized)
                ->first();

            if ($day === null) {
                try {
                    // Transacción anidada = savepoint: si el `insert` choca con
                    // `(user_id, date)`, Postgres solo aborta el savepoint y la
                    // consulta de recuperación puede ejecutarse. Envolver el
                    // `create` en la transacción externa dejaría toda la
                    // transacción abortada (25P02).
                    $day = DB::transaction(
                        fn (): Day => Day::create(['user_id' => $user->id, 'date' => $normalized])
                    );
                } catch (UniqueConstraintViolationException) {
                    // Otra request creó el día entre el `select` y el `insert`:
                    // se usa la fila existente en vez de devolver un 500.
                    $day = Day::query()
                        ->where('user_id', $user->id)
                        ->whereDate('date', $normalized)
                        ->firstOrFail();
                }
            }

            /** @var Day $day */
            if (! $this->canMaterialize($user, $normalized)) {
                return $day;
            }

            $rules = $this->rulesForDate($user, $normalized);

            /** @var Collection<int, DayItem> $itemsByRule */
            $itemsByRule = $day->items()
                ->whereNotNull('rule_id')
                ->get()
                ->keyBy(fn (DayItem $item): int => (int) $item->rule_id);

            /** @var Collection<int, DayItem> $createdItems */
            $createdItems = collect();

            foreach ($rules as $rule) {
                if ($itemsByRule->has((int) $rule->id)) {
                    continue;
                }

                $item = DayItem::firstOrCreate(
                    ['day_id' => $day->id, 'rule_id' => $rule->id],
                    [
                        'task_id' => $rule->task_id,
                        'media_entry_id' => $rule->media_entry_id,
                        'title' => $rule->title,
                        'kind' => $rule->kind,
                        'anchor' => $rule->anchor ?? 'no_anchor',
                        'start_time' => $rule->start_time,
                        'duration_min' => $rule->duration_min,
                        'position' => $rule->position,
                        'state' => 'pending',
                        'progress_awarded' => 0,
                    ],
                );

                $itemsByRule->put((int) $rule->id, $item);

                if ($item->wasRecentlyCreated) {
                    $createdItems->put($item->id, $item);
                }
            }

            $this->resolveChains($rules, $itemsByRule, $createdItems);

            return $day;
        });
    }

    /**
     * Vista previa de las reglas que aplicarían a la fecha, sin escribir nada.
     *
     * @return array{date: string, rules: array<int, array<string, mixed>>}
     */
    public function preview(User $user, string $date): array
    {
        $normalized = Carbon::parse($date)->toDateString();

        return [
            'date' => $date,
            'rules' => $this->rulesForDate($user, $normalized)
                ->map(fn (PlanRule $rule): array => [
                    'rule_id' => $rule->id,
                    'title' => $rule->title,
                    'kind' => $rule->kind,
                    'anchor' => $rule->anchor,
                    'after_rule_id' => $rule->after_rule_id,
                    'start_time' => $rule->start_time,
                    'duration_min' => $rule->duration_min,
                    'position' => $rule->position,
                    'task' => $rule->task === null ? null : [
                        'id' => $rule->task->id,
                        'title' => $rule->task->title,
                    ],
                    'media' => $rule->mediaEntry === null ? null : [
                        'id' => $rule->mediaEntry->id,
                        'title' => $rule->mediaEntry->title,
                        'type' => $rule->mediaEntry->type?->value,
                        'cover_url' => $rule->mediaEntry->cover_url,
                        'progress_current' => $rule->mediaEntry->progress_current,
                        'progress_total' => $rule->mediaEntry->progress_total,
                        'progress_unit' => $rule->mediaEntry->progress_unit?->value,
                    ],
                ])
                ->values()
                ->all(),
        ];
    }

    private function canMaterialize(User $user, string $date): bool
    {
        return $date <= now($user->localTimezone())->toDateString();
    }

    /**
     * @return Collection<int, PlanRule>
     */
    private function rulesForDate(User $user, string $date): Collection
    {
        $weekday = Carbon::parse($date)->dayOfWeek;

        return PlanRule::query()
            ->where('user_id', $user->id)
            ->activeForWeekday($weekday)
            ->with([
                'task:id,title',
                'mediaEntry:id,title,type,cover_url,progress_current,progress_total,progress_unit',
            ])
            ->orderBy('position')
            ->orderBy('id')
            ->get();
    }

    /**
     * Segunda pasada: encadena cada ocurrencia recién creada a la ocurrencia de
     * su regla destino si ambas existen ese día. Nunca toca ocurrencias que ya
     * existían (el usuario puede haber quitado la cadena a propósito).
     *
     * @param  Collection<int, PlanRule>  $rules
     * @param  Collection<int, DayItem>  $itemsByRule
     * @param  Collection<int, DayItem>  $createdItems
     */
    private function resolveChains(Collection $rules, Collection $itemsByRule, Collection $createdItems): void
    {
        foreach ($rules as $rule) {
            if ($rule->after_rule_id === null) {
                continue;
            }

            $item = $itemsByRule->get((int) $rule->id);
            $target = $itemsByRule->get((int) $rule->after_rule_id);

            if ($item === null || $target === null || ! $createdItems->has($item->id)) {
                continue;
            }

            $item->update([
                'after_item_id' => $target->id,
                'anchor' => 'no_anchor',
            ]);
        }
    }
}
