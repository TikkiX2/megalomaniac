<?php

declare(strict_types=1);

namespace App\Http\Requests\Media;

use App\Media\Enums\MediaSource;
use App\Media\Enums\MediaStatus;
use App\Media\Enums\MediaType;
use App\Media\Enums\ProgressUnit;
use App\Models\MediaEntry;
use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Validates a new library entry, whether it comes from a remote candidate or
 * from the manual form.
 *
 * Remote candidates are enriched from provider payloads and can carry
 * pathologically long strings (titles, creators, genre names), so string
 * trimming/truncation happens before validation instead of turning a valid
 * import into a 422.
 */
class StoreMediaEntryRequest extends FormRequest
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
            'external_source' => ['required', Rule::enum(MediaSource::class)],
            'external_id' => ['nullable', 'string', 'max:128'],
            // The index URL the dialog was opened from, so a store can return
            // to the same filters. Only this area is accepted: an absolute URL
            // here would be an open redirect.
            'return_to' => ['nullable', 'string', 'max:2048', 'regex:/^\/multimedia\/?(\?[^\r\n]*)?$/'],
            'title' => ['required', 'string', 'max:255'],
            'original_title' => ['nullable', 'string', 'max:255'],
            'year' => ['nullable', 'integer', 'between:1,2100'],
            'creator' => ['nullable', 'string', 'max:255'],
            'synopsis' => ['nullable', 'string', 'max:20000'],
            'cover_url' => ['nullable', 'url', 'max:2048'],
            'genres' => ['nullable', 'array', 'max:20'],
            'genres.*' => ['string', 'max:60'],
            'tags' => ['nullable', 'array', 'max:20'],
            // A numeric name would make a tag indistinguishable from an id in
            // the payload, so id-shaped labels are rejected outright.
            'tags.*' => ['string', 'max:40', 'not_regex:/^\d+$/'],
            'metadata' => ['nullable', 'array'],
            'status' => ['nullable', Rule::enum(MediaStatus::class)],
            'rating' => ['nullable', 'numeric', 'between:0,10'],
            'review' => ['nullable', 'array'],
            'favorite' => ['nullable', 'boolean'],
            'progress_current' => ['nullable', 'integer', 'min:0'],
            'progress_total' => ['nullable', 'integer', 'min:0'],
            'progress_unit' => ['nullable', Rule::enum(ProgressUnit::class)],
        ];
    }

    protected function prepareForValidation(): void
    {
        $data = [];

        foreach (['title', 'original_title', 'creator', 'synopsis', 'cover_url', 'external_id'] as $field) {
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

        // The Yoopta editor serializes an empty document as [], which is not a
        // useful review and would fail the nullable array contract as an
        // empty document instead of "no review".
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

    /**
     * A remote id is only meaningful together with the source that owns it:
     * `type=book` cannot carry a TMDB id, an external source must bring an id,
     * a manual row must not pretend to have one, and the same work cannot be
     * imported twice for the same user.
     *
     * @return array<int, callable>
     */
    public function after(): array
    {
        return [
            function (Validator $validator): void {
                $type = MediaType::tryFrom((string) $this->input('type'));
                $source = MediaSource::tryFrom((string) $this->input('external_source'));

                if ($type === null || $source === null) {
                    return;
                }

                $externalId = $this->input('external_id');
                $hasExternalId = is_string($externalId) && $externalId !== '';

                if ($source === MediaSource::Manual) {
                    if ($hasExternalId) {
                        $validator->errors()->add('external_id', 'Una obra manual no puede tener un identificador externo.');
                    }

                    return;
                }

                if ($source !== $type->primarySource()) {
                    $validator->errors()->add('external_source', 'La fuente no corresponde al tipo de obra.');
                }

                if (! $hasExternalId) {
                    $validator->errors()->add('external_id', 'Una fuente externa necesita un identificador.');

                    return;
                }

                $duplicate = MediaEntry::query()
                    ->where('user_id', $this->user()?->getKey())
                    ->where('external_source', $source->value)
                    ->where('external_id', $externalId)
                    ->exists();

                if ($duplicate) {
                    $validator->errors()->add('external_id', 'Esta obra ya está en tu biblioteca.');
                }
            },
        ];
    }
}
