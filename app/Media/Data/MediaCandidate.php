<?php

declare(strict_types=1);

namespace App\Media\Data;

use App\Media\Enums\MediaSource;
use App\Media\Enums\MediaType;
use App\Media\Enums\ProgressUnit;

/**
 * Canonical, source-agnostic search result produced by every adapter and
 * cached by MediaSourceManager.
 */
final readonly class MediaCandidate
{
    /**
     * Resolved in the constructor so adapters may omit it and inherit the
     * unit that belongs to the media type.
     */
    public ProgressUnit $progressUnit;

    /**
     * @param  array<int, string>  $genres
     * @param  array<string, mixed>  $metadata
     */
    public function __construct(
        public MediaType $type,
        public MediaSource $source,
        public string $externalId,
        public string $title,
        public ?string $originalTitle = null,
        public ?int $year = null,
        public ?string $creator = null,
        public ?string $synopsis = null,
        public ?string $coverUrl = null,
        public array $genres = [],
        public ?int $totalUnits = null,
        ?ProgressUnit $progressUnit = null,
        public array $metadata = [],
    ) {
        $this->progressUnit = $progressUnit ?? $type->progressUnit();
    }

    /**
     * Cache-safe representation; keys match the search endpoint payload.
     *
     * @return array<string, mixed>
     */
    public function toArray(): array
    {
        return [
            'type' => $this->type->value,
            'source' => $this->source->value,
            'external_id' => $this->externalId,
            'title' => $this->title,
            'original_title' => $this->originalTitle,
            'year' => $this->year,
            'creator' => $this->creator,
            'synopsis' => $this->synopsis,
            'cover_url' => $this->coverUrl,
            'genres' => $this->genres,
            'total_units' => $this->totalUnits,
            'progress_unit' => $this->progressUnit->value,
            'metadata' => $this->metadata,
        ];
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public static function fromArray(array $data): self
    {
        $type = MediaType::from((string) $data['type']);
        $progressUnit = isset($data['progress_unit'])
            ? ProgressUnit::tryFrom((string) $data['progress_unit'])
            : null;

        return new self(
            type: $type,
            source: MediaSource::from((string) $data['source']),
            externalId: (string) $data['external_id'],
            title: (string) $data['title'],
            originalTitle: self::stringOrNull($data['original_title'] ?? null),
            year: is_numeric($data['year'] ?? null) ? (int) $data['year'] : null,
            creator: self::stringOrNull($data['creator'] ?? null),
            synopsis: self::stringOrNull($data['synopsis'] ?? null),
            coverUrl: self::stringOrNull($data['cover_url'] ?? null),
            genres: array_values(array_filter(
                array_map(static fn (mixed $genre): string => (string) $genre, (array) ($data['genres'] ?? [])),
                static fn (string $genre): bool => $genre !== '',
            )),
            totalUnits: is_numeric($data['total_units'] ?? null) ? (int) $data['total_units'] : null,
            progressUnit: $progressUnit,
            metadata: (array) ($data['metadata'] ?? []),
        );
    }

    private static function stringOrNull(mixed $value): ?string
    {
        return is_string($value) && $value !== '' ? $value : null;
    }
}
