<?php

declare(strict_types=1);

namespace App\Http\Requests\Media;

use Illuminate\Foundation\Http\FormRequest;

/**
 * Autosave of the review document of an entry.
 *
 * The body is only the Yoopta value: the endpoint exists so the editor can
 * persist typing without resending the rest of the sheet, so any other field
 * is ignored rather than validated.
 */
class UpdateMediaReviewRequest extends FormRequest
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
            'review' => ['present', 'nullable', 'array'],
        ];
    }

    protected function prepareForValidation(): void
    {
        // The Yoopta editor serializes an empty document as [], which means
        // "no review" rather than an empty document.
        if ($this->input('review') === []) {
            $this->merge(['review' => null]);
        }
    }
}
