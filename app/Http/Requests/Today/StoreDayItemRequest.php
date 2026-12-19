<?php

namespace App\Http\Requests\Today;

use App\Models\DayItem;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreDayItemRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $userId = $this->user()->id;

        return [
            'date' => ['required', 'date_format:Y-m-d'],
            'kind' => ['required', 'in:'.implode(',', DayItem::KINDS)],
            'title' => ['nullable', 'string', 'max:255', 'required_if:kind,obligation'],
            'task_id' => [
                'nullable',
                'required_if:kind,task',
                'integer',
                // El booleano va en un closure: serializado como parámetro del
                // rule se convierte en cadena vacía y SQLite/Postgres no lo
                // comparan igual contra `0`/`false`.
                Rule::exists('project_tasks', 'id')
                    ->where('user_id', $userId)
                    ->where(fn ($query) => $query->whereNull('archived_at')->where('is_done', false)),
            ],
            'media_entry_id' => [
                'nullable',
                'required_if:kind,media',
                'integer',
                Rule::exists('media_entries', 'id')->where('user_id', $userId),
            ],
            'anchor' => ['nullable', 'in:'.implode(',', DayItem::ANCHORS)],
            'after_item_id' => ['nullable', 'integer', Rule::exists('day_items', 'id')],
            'start_time' => ['nullable', 'date_format:H:i'],
            'duration_min' => ['nullable', 'integer', 'min:1', 'max:1440'],
            'position' => ['nullable', 'integer', 'min:0'],
        ];
    }

    /**
     * Mensajes en español: la UI del día y del tablero muestra el primero que
     * devuelva el server.
     */
    public function messages(): array
    {
        return [
            'date.required' => __('today.validation.store_day_item.date_required'),
            'date.date_format' => __('today.validation.store_day_item.date_date_format'),
            'kind.required' => __('today.validation.store_day_item.kind_required'),
            'kind.in' => __('today.validation.store_day_item.kind_in'),
            'title.required_if' => __('today.validation.store_day_item.title_required_if'),
            'title.max' => __('today.validation.store_day_item.title_max'),
            'task_id.required_if' => __('today.validation.store_day_item.task_id_required_if'),
            'task_id.exists' => __('today.validation.store_day_item.task_id_exists'),
            'media_entry_id.required_if' => __('today.validation.store_day_item.media_entry_id_required_if'),
            'media_entry_id.exists' => __('today.validation.store_day_item.media_entry_id_exists'),
            'anchor.in' => __('today.validation.anchor_in'),
            'after_item_id.exists' => __('today.validation.store_day_item.after_item_id_exists'),
            'start_time.date_format' => __('today.validation.store_day_item.start_time_date_format'),
            'duration_min.integer' => __('today.validation.store_day_item.duration_min_integer'),
            'duration_min.min' => __('today.validation.store_day_item.duration_min_min'),
            'duration_min.max' => __('today.validation.store_day_item.duration_min_max'),
            'position.integer' => __('today.validation.position_integer'),
            'position.min' => __('today.validation.position_min'),
        ];
    }
}
