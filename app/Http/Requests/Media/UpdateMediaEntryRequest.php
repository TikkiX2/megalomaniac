<?php

declare(strict_types=1);

namespace App\Http\Requests\Media;

use App\Media\Enums\MediaStatus;
use App\Media\Enums\ProgressUnit;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Partial edit of an existing library entry.
 *
 * Every rule is `sometimes` because the detail sheet patches one field at a
 * time. Identity fields (`type`, `external_source`, `external_id`) are not
 * accepted: importing the same source again would break the per-user unique
 * row, and changing the type would invalidate the stored metadata.
 */
class UpdateMediaEntryRequest extends FormRequest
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
            'title' => ['sometimes', 'required', 'string', 'max:255'],
            'original_title' => ['sometimes', 'nullable', 'string', 'max:255'],
            'year' => ['sometimes', 'nullable', 'integer', 'between:1,2100'],
            'creator' => ['sometimes', 'nullable', 'string', 'max:255'],
            'synopsis' => ['sometimes', 'nullable', 'string', 'max:20000'],
            'cover_url' => ['sometimes', 'nullable', 'url', 'max:2048'],
            'genres' => ['sometimes', 'nullable', 'array', 'max:20'],
            'genres.*' => ['string', 'max:60'],
            'tags' => ['sometimes', 'nullable', 'array', 'max:20'],
            // A numeric name would make a tag indistinguishable from an id in
            // the payload, so id-shaped labels are rejected outright.
            'tags.*' => ['string', 'max:40', 'not_regex:/^\d+$/'],
            'status' => ['sometimes', 'required', Rule::enum(MediaStatus::class)],
            'rating' => ['sometimes', 'nullable', 'numeric', 'between:0,10'],
            'review' => ['sometimes', 'nullable', 'array'],
            'favorite' => ['sometimes', 'boolean'],
            'progress_current' => ['sometimes', 'integer', 'min:0'],
            'progress_total' => ['sometimes', 'nullable', 'integer', 'min:0'],
            'progress_unit' => ['sometimes', 'required', Rule::enum(ProgressUnit::class)],
        ];
    }

    protected function prepareForValidation(): void
    {
        $data = [];

        foreach (['title', 'original_title', 'creator', 'synopsis', 'cover_url'] as $field) {
            $value = $this->input($field);

            if (is_string($value)) {
                $data[$field] = trim($value);
            }
        }

        foreach (['title', 'original_title', 'creator'] as $field) {
            if (isset($data[$field])) {
                $data[$field] = mb_substr($data[$field], 0, 255);
            }
        }

        // The Yoopta editor serializes an empty document as [], which means
        // "no review" rather than an empty document.
        if ($this->input('review') === []) {
            $data['review'] = null;
        }

        $genres = $this->input('genres');

        if (is_array($genres)) {
            $data['genres'] = array_slice(array_map(
                static fn (mixed $genre): mixed => is_string($genre) ? mb_substr(trim($genre), 0, 60) : $genre,
                array_values($genres),
            ), 0, 20);
        }

        $tags = $this->input('tags');

        if (is_array($tags)) {
            // Normalize to the stored form before validating: `max:40` and the
            // id-shaped check must see what will actually be persisted, not
            // the raw text. Blank chips are dropped; the service normalizes
            // again as a defense for direct callers.
            $data['tags'] = array_values(array_filter(
                array_map(
                    static fn (mixed $tag): mixed => is_string($tag)
                        ? mb_strtolower(preg_replace('/\s+/u', ' ', trim($tag)) ?? '')
                        : $tag,
                    $tags,
                ),
                static fn (mixed $tag): bool => $tag !== null && (! is_string($tag) || $tag !== ''),
            ));
        }

        $this->merge($data);
    }
}
