<?php

namespace App\Http\Requests\Today;

use App\Models\DayItem;
use Illuminate\Foundation\Http\FormRequest;

class ScheduleDayItemRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'date' => ['required', 'date_format:Y-m-d'],
            'anchor' => ['required', 'in:'.implode(',', DayItem::ANCHORS)],
            'position' => ['nullable', 'integer', 'min:0'],
        ];
    }
}
