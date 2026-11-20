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
            'date.required' => 'La fecha es obligatoria.',
            'date.date_format' => 'La fecha debe tener el formato AAAA-MM-DD.',
            'kind.required' => 'El tipo de ítem es obligatorio.',
            'kind.in' => 'El tipo de ítem no es válido.',
            'title.required_if' => 'La obligación necesita un título.',
            'title.max' => 'El título no puede superar los 255 caracteres.',
            'task_id.required_if' => 'Elegí la tarea que querés programar.',
            'task_id.exists' => 'La tarea no existe, está archivada o ya está hecha.',
            'media_entry_id.required_if' => 'Elegí la obra que querés programar.',
            'media_entry_id.exists' => 'La obra no existe.',
            'anchor.in' => 'El momento del día elegido no es válido.',
            'after_item_id.exists' => 'El ítem anterior ya no existe.',
            'start_time.date_format' => 'La hora de inicio debe tener el formato HH:MM.',
            'duration_min.integer' => 'La duración debe ser un número entero de minutos.',
            'duration_min.min' => 'La duración debe ser de al menos 1 minuto.',
            'duration_min.max' => 'La duración no puede superar un día.',
            'position.integer' => 'La posición debe ser un número entero.',
            'position.min' => 'La posición no puede ser negativa.',
        ];
    }
}
