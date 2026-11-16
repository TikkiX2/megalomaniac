<?php

declare(strict_types=1);

namespace App\Http\Requests\Media;

use Illuminate\Foundation\Http\FormRequest;

/**
 * Quick progress bump from the detail sheet.
 *
 * The upper bound is not validated: the service clamps `current` to the stored
 * total, so an over-shoot means "finished" instead of a 422.
 */
class UpdateMediaProgressRequest extends FormRequest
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
            'current' => ['required', 'integer', 'min:0'],
        ];
    }
}
