<?php

namespace App\Services\Today;

use App\Models\Day;
use App\Models\DayItem;

/**
 * Payload del día que comparten Hoy y Mañana. Una sola forma para que la fila
 * y el diálogo del ítem rendericen tarea, proyecto y obra sin recargar.
 */
class DayPayloadService
{
    /**
     * @return array{id: int, date: string, items: array<int, array<string, mixed>>}
     */
    public function for(Day $day): array
    {
        $day->loadMissing([
            'items.task:id,title,project_id',
            'items.task.project:id,name,color',
            'items.mediaEntry:id,title,type,cover_url,progress_current,progress_total,progress_unit',
        ]);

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
}
