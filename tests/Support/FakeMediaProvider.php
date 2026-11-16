<?php

declare(strict_types=1);

namespace Tests\Support;

use App\Media\Contracts\MediaProvider;
use App\Media\Data\MediaCandidate;
use App\Media\Enums\MediaSource;
use App\Media\Enums\MediaType;
use App\Media\Enums\ProgressUnit;
use RuntimeException;

/**
 * Configurable in-memory media provider used to exercise MediaSourceManager
 * without HTTP. It only claims movies so unsupported-type paths stay testable.
 */
class FakeMediaProvider implements MediaProvider
{
    public int $calls = 0;

    public int $lookupCalls = 0;

    public function __construct(
        private readonly bool $throws = false,
        private readonly bool $empty = false,
    ) {}

    public function source(): MediaSource
    {
        return MediaSource::Tmdb;
    }

    public function supports(MediaType $type): bool
    {
        return $type === MediaType::Movie;
    }

    /**
     * @return array<int, MediaCandidate>
     */
    public function search(MediaType $type, string $query): array
    {
        $this->calls++;

        if ($this->throws) {
            throw new RuntimeException('Fake provider is down.');
        }

        if ($this->empty) {
            return [];
        }

        return [
            $this->candidate('603', 'Dune', 2021),
            $this->candidate('693134', 'Dune: Part Two', 2024),
        ];
    }

    public function lookup(MediaType $type, string $externalId): ?MediaCandidate
    {
        $this->lookupCalls++;

        if ($this->throws) {
            throw new RuntimeException('Fake provider is down.');
        }

        return $externalId === '603' ? $this->candidate('603', 'Dune', 2021) : null;
    }

    private function candidate(string $externalId, string $title, int $year): MediaCandidate
    {
        return new MediaCandidate(
            type: MediaType::Movie,
            source: MediaSource::Tmdb,
            externalId: $externalId,
            title: $title,
            originalTitle: $title,
            year: $year,
            creator: 'Denis Villeneuve',
            synopsis: 'Paul Atreides llega a Arrakis.',
            coverUrl: 'https://image.tmdb.org/t/p/w500/poster.jpg',
            genres: ['Science Fiction'],
            totalUnits: 1,
            progressUnit: ProgressUnit::Views,
            metadata: ['runtime' => 155],
        );
    }
}
