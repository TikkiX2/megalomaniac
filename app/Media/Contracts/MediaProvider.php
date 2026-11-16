<?php

declare(strict_types=1);

namespace App\Media\Contracts;

use App\Media\Data\MediaCandidate;
use App\Media\Enums\MediaSource;
use App\Media\Enums\MediaType;

/**
 * Single contract implemented by every remote media adapter.
 *
 * Implementations are registered under the `media.providers` container tag and
 * must never assume their API key is present: return an empty array / null
 * instead of throwing when the source is unconfigured or the payload is
 * malformed. Genuine transport failures may throw; MediaSourceManager isolates
 * them per source.
 */
interface MediaProvider
{
    /**
     * Stable source identifier this adapter answers for.
     */
    public function source(): MediaSource;

    /**
     * Whether the adapter can search the given media type.
     */
    public function supports(MediaType $type): bool;

    /**
     * Normalized search results, best match first.
     *
     * @return array<int, MediaCandidate>
     */
    public function search(MediaType $type, string $query): array;

    /**
     * Fetch a single work by its source-native identifier.
     */
    public function lookup(MediaType $type, string $externalId): ?MediaCandidate;
}
