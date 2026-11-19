<?php

declare(strict_types=1);

namespace App\Http\Requests\Media;

use Illuminate\Foundation\Http\FormRequest;

/**
 * Saves the note of a single unit of an entry.
 *
 * Saving is an upsert, so the same payload twice replaces the text instead of
 * failing; the unit only has to point to a 1-based position. The type of the
 * entry is checked by the service, which also owns the delete path.
 */
class StoreMediaProgressNoteRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return [
            'unit_index' => ['required', 'integer', 'min:1'],
            'body' => ['required', 'string', 'max:2000'],
        ];
    }

    protected function prepareForValidation(): void
    {
        $body = $this->input('body');

        if (is_string($body)) {
            // An empty note is "no note": trimming before the rules run turns
            // a blank body into the `required` failure it really is.
            $this->merge(['body' => trim($body)]);
        }
    }
}
