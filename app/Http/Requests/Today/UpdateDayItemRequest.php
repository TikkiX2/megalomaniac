<?php

namespace App\Http\Requests\Today;

use App\Models\DayItem;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateDayItemRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->route('item')?->day?->user_id === $this->user()->id;
    }

    public function rules(): array
    {
        return [
            'state' => ['sometimes', 'in:pending,done'],
            'closing_note' => ['sometimes', 'nullable', 'string', 'max:255'],
            'title' => ['sometimes', 'string', 'max:255'],
            'anchor' => ['sometimes', 'nullable', 'in:'.implode(',', DayItem::ANCHORS)],
            'after_item_id' => ['sometimes', 'nullable', 'integer', Rule::exists('day_items', 'id')],
            'start_time' => ['sometimes', 'nullable', 'date_format:H:i'],
            'duration_min' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:1440'],
            'apply_to_rule' => ['sometimes', 'boolean'],
        ];
    }
}
