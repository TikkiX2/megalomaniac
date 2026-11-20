<?php

namespace App\Services\Today;

use App\Media\Enums\ProgressUnit;
use App\Models\Day;
use App\Models\DayItem;
use App\Models\MediaEntry;
use App\Services\Media\MediaEntryService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class PlanItemService
{
    /**
     * Mensaje único para el rechazo de mover una ocurrencia entre días.
     */
    public const RULE_CROSS_DAY_MESSAGE = 'Las ocurrencias de una regla no se mueven entre días; editalas desde la plantilla o saltealas.';

    public function __construct(private readonly MediaEntryService $media) {}

    /**
     * Valida que la cadena apunte a un ítem del mismo día y que no forme un ciclo.
     *
     * @throws ValidationException
     */
    public function validateChain(Day $day, ?int $afterItemId, ?int $ignoreItemId = null): void
    {
        if ($afterItemId === null) {
            return;
        }

        $target = DayItem::find($afterItemId);

        if ($target === null || $target->day_id !== $day->id) {
            throw ValidationException::withMessages([
                'after_item_id' => 'El ítem destino debe ser del mismo día.',
            ]);
        }

        $visited = [];
        $cursor = $target;

        while ($cursor !== null) {
            if ($ignoreItemId !== null && $cursor->id === $ignoreItemId) {
                throw ValidationException::withMessages([
                    'after_item_id' => 'La cadena no puede contener ciclos.',
                ]);
            }

            if (isset($visited[$cursor->id]) || count($visited) >= 10) {
                throw ValidationException::withMessages([
                    'after_item_id' => 'La cadena no puede contener ciclos.',
                ]);
            }

            $visited[$cursor->id] = true;
            $cursor = $cursor->afterItem;
        }
    }

    /**
     * Copia los cambios de una ocurrencia a su regla de planificación.
     *
     * @param  array<string, mixed>  $attributes
     *
     * @throws ValidationException
     */
    public function applyToRule(DayItem $item, array $attributes): void
    {
        $rule = $item->rule;

        if ($rule === null) {
            throw ValidationException::withMessages([
                'apply_to_rule' => 'Solo las ocurrencias de una regla se pueden aplicar a la regla.',
            ]);
        }

        $title = $attributes['title'] ?? $rule->title;

        // El título del ítem admite 255 caracteres y el de la regla 160: se
        // rechaza antes de escribir para no fallar en Postgres con un 500.
        if (mb_strlen((string) $title) > 160) {
            throw ValidationException::withMessages([
                'apply_to_rule' => 'El título de una regla no puede superar los 160 caracteres.',
            ]);
        }

        $updates = [
            'title' => $title,
            'anchor' => $attributes['anchor'] ?? $rule->anchor,
            'start_time' => array_key_exists('start_time', $attributes) ? $attributes['start_time'] : $rule->start_time,
            'duration_min' => array_key_exists('duration_min', $attributes) ? $attributes['duration_min'] : $rule->duration_min,
        ];

        // Solo se toca la cadena de la regla cuando el payload la modifica
        // explícitamente; un renombre no debe desencadenar la regla.
        if (array_key_exists('after_item_id', $attributes)) {
            $afterItemId = $attributes['after_item_id'];
            $afterRuleId = null;

            if ($afterItemId !== null) {
                $target = DayItem::find($afterItemId);

                if ($target?->rule_id === null) {
                    throw ValidationException::withMessages([
                        'apply_to_rule' => 'La cadena debe apuntar a otra ocurrencia de regla.',
                    ]);
                }

                $afterRuleId = $target->rule_id;
            }

            $updates['after_rule_id'] = $afterRuleId;
            $updates['anchor'] = $afterRuleId !== null
                ? 'no_anchor'
                : ($attributes['anchor'] ?? $rule->anchor);
        }

        $rule->update($updates);
    }

    /**
     * Credita en la biblioteca el avance de una obra al completar la ocurrencia.
     *
     * El guard `progress_awarded` hace la operación idempotente: desmarcar no
     * resta y volver a marcar no suma dos veces.
     */
    public function awardMediaProgress(DayItem $item): void
    {
        if ($item->state !== 'done' || $item->kind !== 'media' || $item->progress_awarded > 0) {
            return;
        }

        $entry = $item->media_entry_id === null
            ? null
            : MediaEntry::find($item->media_entry_id);

        if ($entry === null) {
            return;
        }

        $delta = $this->mediaDelta($item, $entry);

        if ($delta === 0) {
            return;
        }

        DB::transaction(function () use ($item, $entry, $delta): void {
            $this->media->setProgress($entry, $entry->progress_current + $delta);

            $item->update(['progress_awarded' => $delta]);
        });
    }

    /**
     * Horas planificadas redondeadas a la unidad de la obra; el resto de las
     * unidades avanza un paso por sesión.
     */
    private function mediaDelta(DayItem $item, MediaEntry $entry): int
    {
        if ($entry->progress_unit !== ProgressUnit::Hours) {
            return 1;
        }

        if ($item->duration_min === null) {
            return 0;
        }

        return max(1, (int) round($item->duration_min / 60));
    }

    /**
     * Mueve el ítem una posición arriba o abajo dentro de su grupo de hermanos.
     */
    public function move(DayItem $item, string $direction): void
    {
        $query = DayItem::query()->where('day_id', $item->day_id);

        if ($item->after_item_id === null) {
            $query->whereNull('after_item_id')->where('anchor', $item->anchor);
        } else {
            $query->where('after_item_id', $item->after_item_id);
        }

        $siblings = $query->orderBy('position')->orderBy('id')->get()->values();
        $index = $siblings->search(fn (DayItem $sibling): bool => $sibling->id === $item->id);

        if ($index === false) {
            return;
        }

        $targetIndex = $direction === 'up' ? $index - 1 : $index + 1;

        if ($siblings->get($targetIndex) === null) {
            return;
        }

        $ids = $siblings->pluck('id')->all();
        [$ids[$index], $ids[$targetIndex]] = [$ids[$targetIndex], $ids[$index]];

        // Re-indexa todo el grupo: las posiciones empatadas (p. ej. todas en 0)
        // también se ordenan de forma determinista. La transacción agrupa las
        // escrituras (todo o nada), pero no difiere las comprobaciones de
        // unicidad: si un índice único sobre (day_id, position) existiera, cada
        // update se validaría al ejecutarse y habría que hacer una pasada a
        // posiciones temporales. Hoy ese índice no existe.
        DB::transaction(function () use ($ids): void {
            foreach ($ids as $position => $id) {
                DayItem::whereKey($id)->update(['position' => $position]);
            }
        });
    }

    /**
     * Reubica el ítem dentro de su día: otro ancla o otra posición.
     *
     * Cambiar de día solo se permite a los ítems sueltos. Una ocurrencia de
     * regla se quedaría además duplicada, porque `ensure()` vuelve a
     * materializar la regla en el día destino: por eso se rechaza en vez de
     * separarla de la regla (se edita desde la plantilla o se saltea).
     * Dentro del mismo día solo se corta la cadena cuando cambia el ancla,
     * porque una cadena pertenece al grupo del ítem al que apunta.
     */
    public function schedule(DayItem $item, Day $targetDay, string $anchor, ?int $position): DayItem
    {
        $dayChanged = (int) $item->day_id !== (int) $targetDay->id;

        if ($dayChanged && $item->rule_id !== null) {
            throw ValidationException::withMessages([
                'date' => self::RULE_CROSS_DAY_MESSAGE,
            ]);
        }

        return DB::transaction(function () use ($item, $targetDay, $anchor, $position, $dayChanged): DayItem {
            $sourceDayId = (int) $item->day_id;
            $sourceAnchor = (string) $item->anchor;
            $sourceAfterItemId = $item->after_item_id;
            $anchorChanged = $item->anchor !== $anchor;

            $item->day_id = (int) $targetDay->id;
            $item->anchor = $anchor;

            if ($dayChanged || $anchorChanged) {
                $item->after_item_id = null;
            }

            $item->save();

            $this->reindexGroup($item, $position);

            /** @var array<string, array{0: int, 1: string, 2: int|null}> $sourceGroups */
            $sourceGroups = [];

            // Los hijos directos se quedan en el día de origen: solo pierden el
            // puntero al padre que se fue, para no quedar ineditables.
            if ($dayChanged) {
                $sourceGroups = $this->detachChildren($item);
            }

            // Los huecos que deja el ítem (o el grupo que cambia de ancla) se
            // cierran para que las posiciones sigan siendo consecutivas.
            if ($dayChanged || $anchorChanged) {
                $key = $this->groupKey($sourceDayId, $sourceAnchor, $sourceAfterItemId);
                $sourceGroups[$key] = [$sourceDayId, $sourceAnchor, $sourceAfterItemId];
            }

            foreach ($sourceGroups as [$groupDayId, $groupAnchor, $groupAfterItemId]) {
                $this->reindexSiblings($groupDayId, $groupAnchor, $groupAfterItemId);
            }

            return $item->refresh();
        });
    }

    /**
     * Suelta los hijos directos del ítem y devuelve los grupos que hay que
     * renumerar en el día de origen.
     *
     * @return array<string, array{0: int, 1: string, 2: int|null}>
     */
    private function detachChildren(DayItem $item): array
    {
        /** @var array<string, array{0: int, 1: string, 2: int|null}> $groups */
        $groups = [];

        $children = DayItem::query()
            ->where('after_item_id', $item->getKey())
            ->get();

        foreach ($children as $child) {
            $child->update(['after_item_id' => null]);

            $dayId = (int) $child->day_id;
            $anchor = (string) $child->anchor;

            $groups[$this->groupKey($dayId, $anchor, null)] = [$dayId, $anchor, null];
        }

        return $groups;
    }

    /**
     * Inserta el ítem en la posición pedida (o al final) y renumera su grupo.
     */
    private function reindexGroup(DayItem $item, ?int $position): void
    {
        /** @var list<int> $siblingIds */
        $siblingIds = $this->groupQuery((int) $item->day_id, (string) $item->anchor, $item->after_item_id)
            ->whereKeyNot($item->getKey())
            ->orderBy('position')
            ->orderBy('id')
            ->pluck('id')
            ->all();

        $index = $position === null
            ? count($siblingIds)
            : max(0, min($position, count($siblingIds)));

        array_splice($siblingIds, $index, 0, [$item->getKey()]);

        $this->writePositions($siblingIds);
    }

    /**
     * Renumera un grupo de hermanos sin insertar nada.
     */
    private function reindexSiblings(int $dayId, string $anchor, ?int $afterItemId): void
    {
        /** @var list<int> $ids */
        $ids = $this->groupQuery($dayId, $anchor, $afterItemId)
            ->orderBy('position')
            ->orderBy('id')
            ->pluck('id')
            ->all();

        $this->writePositions($ids);
    }

    /**
     * @param  list<int>  $ids
     */
    private function writePositions(array $ids): void
    {
        foreach ($ids as $position => $id) {
            DayItem::whereKey($id)->update(['position' => $position]);
        }
    }

    /**
     * Hermanos del ítem: mismo día y misma cadena, o misma ancla si está suelto.
     */
    private function groupQuery(int $dayId, string $anchor, ?int $afterItemId): Builder
    {
        $query = DayItem::query()->where('day_id', $dayId);

        if ($afterItemId !== null) {
            return $query->where('after_item_id', $afterItemId);
        }

        return $query->whereNull('after_item_id')->where('anchor', $anchor);
    }

    /**
     * Clave estable para deduplicar grupos a renumerar.
     */
    private function groupKey(int $dayId, string $anchor, ?int $afterItemId): string
    {
        return $dayId.'|'.$anchor.'|'.($afterItemId === null ? 'null' : (string) $afterItemId);
    }
}
