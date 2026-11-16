<?php

declare(strict_types=1);

namespace App\Http\Requests\Media;

use App\Media\Enums\MediaType;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class MediaSearchRequest extends FormRequest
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
            'type' => ['required', Rule::enum(MediaType::class)],
            'q' => ['required', 'string', 'min:2', 'max:120'],
        ];
    }
}
