<?php

declare(strict_types=1);

namespace App\Media\Data;

/**
 * Aggregated result of one search across every applicable provider.
 */
final readonly class MediaSearchResult
{
    /**
     * @param  array<int, MediaCandidate>  $candidates
     * @param  array<int, string>  $failedSources  Human-readable source labels.
     */
    public function __construct(
        public array $candidates = [],
        public array $failedSources = [],
    ) {}

    /**
     * @return array{candidates: array<int, array<string, mixed>>, failed_sources: array<int, string>}
     */
    public function toArray(): array
    {
        return [
            'candidates' => array_values(array_map(
                static fn (MediaCandidate $candidate): array => $candidate->toArray(),
                $this->candidates,
            )),
            'failed_sources' => $this->failedSources,
        ];
    }
}
