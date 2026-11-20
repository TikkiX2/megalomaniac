<?php

namespace App\Http\Requests\Today;

use App\Models\DayItem;
use Illuminate\Foundation\Http\FormRequest;

class ScheduleDayItemRequest extends FormRequest
{
    /**
     * El ítem ajeno no existe para el usuario: se responde 404 antes de validar
     * el payload, para no revelar que la fila está ocupada por otra cuenta.
     */
    public function authorize(): bool
    {
        $item = $this->route('item');

        abort_unless(
            $item instanceof DayItem && $item->day?->user_id === $this->user()?->id,
            404,
        );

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
