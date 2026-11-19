<?php

declare(strict_types=1);

namespace App\Http\Requests\Media;

use Illuminate\Foundation\Http\FormRequest;

/**
 * Starts a new cycle of a finished entry.
 *
 * The snapshot is taken from the entry itself, so the request carries no body
 * today; the authorization rule is the scoped route binding.
 */
class StoreMediaSessionRequest extends FormRequest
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
        return [];
    }
}
