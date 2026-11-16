<?php

declare(strict_types=1);

namespace App\Media;

use App\Media\Contracts\MediaProvider;
use App\Media\Data\MediaCandidate;
use App\Media\Data\MediaSearchResult;
use App\Media\Enums\MediaSource;
use App\Media\Enums\MediaType;
use Illuminate\Support\Facades\Cache;
use Throwable;

/**
 * Registry and dispatcher for every remote media adapter.
 *
 * Providers are constructor-injected (the service provider passes the
 * `media.providers` tag) instead of resolved here, so a test can build the
 * manager from fakes. Searches are cached per source/type/query and every
 * provider call is isolated: a dead, rate-limited or malformed adapter becomes
 * a `failedSources` entry (or a null lookup), never an exception for the
 * caller.
 */
class MediaSourceManager
{
    /**
     * @var array<int, MediaProvider>
     */
    private readonly array $providers;

    public function __construct(iterable $providers)
    {
        $resolved = [];

        foreach ($providers as $provider) {
            if ($provider instanceof MediaProvider) {
                $resolved[] = $provider;
            }
        }

        $this->providers = $resolved;
    }

    /**
     * Search every provider that handles the type, or only the requested source.
     *
     * A manual source never hits the network, so it short-circuits to an empty
     * result.
     */
    public function search(MediaType $type, string $query, ?MediaSource $source = null): MediaSearchResult
    {
        $query = trim($query);

        if ($source === MediaSource::Manual || $query === '') {
            return new MediaSearchResult;
        }

        $candidates = [];
        $failedSources = [];

        foreach ($this->providersFor($type, $source) as $provider) {
            try {
                foreach ($this->searchProvider($provider, $type, $query) as $candidate) {
                    $candidates[] = $candidate;
                }
            } catch (Throwable) {
                $failedSources[] = $provider->source()->label();
            }
        }

        return new MediaSearchResult(
            candidates: $candidates,
            failedSources: array_values(array_unique($failedSources)),
        );
    }

    /**
     * Fetch one work from a specific source; null when unsupported or failing.
     */
    public function lookup(MediaType $type, MediaSource $source, string $externalId): ?MediaCandidate
    {
        $externalId = trim($externalId);

        if ($source === MediaSource::Manual || $externalId === '') {
            return null;
        }

        foreach ($this->providersFor($type, $source) as $provider) {
            try {
                $candidate = $provider->lookup($type, $externalId);
            } catch (Throwable) {
                return null;
            }

            if ($candidate !== null) {
                return $candidate;
            }
        }

        return null;
    }

    /**
     * @return array<int, MediaProvider>
     */
    private function providersFor(MediaType $type, ?MediaSource $source): array
    {
        return array_values(array_filter(
            $this->providers,
            static fn (MediaProvider $provider): bool => $provider->supports($type)
                && ($source === null || $provider->source() === $source),
        ));
    }

    /**
     * Serve one provider from cache, falling back to a live call that is
     * written through as DTO rows.
     *
     * @return array<int, MediaCandidate>
     */
    private function searchProvider(MediaProvider $provider, MediaType $type, string $query): array
    {
        $key = sprintf(
            'media:search:%s:%s:%s',
            $provider->source()->value,
            $type->value,
            sha1($query),
        );

        $cached = Cache::get($key);

        // An empty list is never cached, so a legacy empty entry (written
        // before this rule) is treated as a miss and refreshed.
        if (is_array($cached) && $cached !== []) {
            try {
                return array_values(array_map(
                    static fn (mixed $row): MediaCandidate => MediaCandidate::fromArray((array) $row),
                    $cached,
                ));
            } catch (Throwable) {
                // A row written by an older DTO shape must not poison every
                // search until the TTL expires.
                Cache::forget($key);
            }
        }

        $candidates = $provider->search($type, $query);

        // Caching an empty result would turn a missing API key into a silent
        // outage for the whole TTL, so only real hits are written through.
        if ($candidates !== []) {
            Cache::put(
                $key,
                array_values(array_map(
                    static fn (MediaCandidate $candidate): array => $candidate->toArray(),
                    $candidates,
                )),
                (int) config('media.cache_ttl'),
            );
        }

        return array_values($candidates);
    }
}
