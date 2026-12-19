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

    /**
     * El menú "Mover a…" y el arrastre muestran el primer mensaje del server:
     * en español para que un 422 no llegue como "The date field is required".
     */
    public function messages(): array
    {
        return [
            'date.required' => __('today.validation.schedule.date_required'),
            'date.date_format' => __('today.validation.schedule.date_date_format'),
            'anchor.required' => __('today.validation.schedule.anchor_required'),
            'anchor.in' => __('today.validation.anchor_in'),
            'position.integer' => __('today.validation.position_integer'),
            'position.min' => __('today.validation.position_min'),
        ];
    }
}
