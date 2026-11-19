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
}
