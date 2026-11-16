<?php

declare(strict_types=1);

namespace App\Media\Sources;

use App\Media\Contracts\MediaProvider;
use App\Media\Data\MediaCandidate;
use App\Media\Enums\MediaSource;
use App\Media\Enums\MediaType;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Support\Facades\Http;

/**
 * TMDB adapter for movies.
 *
 * Search results and detail lookups are normalized into MediaCandidate; a
 * missing API key, unsupported type or unrecognizable payload yields an empty
 * list / null instead of an exception so the manager only has to isolate real
 * transport failures. A movie counts as a single viewable unit, hence
 * totalUnits = 1 and the Views progress unit.
 */
final class TmdbSource implements MediaProvider
{
    private const BASE_URL = 'https://api.themoviedb.org/3';

    private const IMAGE_URL = 'https://image.tmdb.org/t/p/w500';

    /**
     * Search results only carry `genre_ids`, so ids are resolved through this
     * stable TMDB movie genre table before reaching the UI.
     *
     * @var array<int, string>
     */
    private const GENRES = [
        28 => 'Acción',
        12 => 'Aventura',
        16 => 'Animación',
        35 => 'Comedia',
        80 => 'Crimen',
        99 => 'Documental',
        18 => 'Drama',
        10751 => 'Familia',
        14 => 'Fantasía',
        36 => 'Historia',
        27 => 'Terror',
        10402 => 'Música',
        9648 => 'Misterio',
        10749 => 'Romance',
        878 => 'Ciencia ficción',
        10770 => 'Película de TV',
        53 => 'Suspense',
        10752 => 'Bélica',
        37 => 'Western',
    ];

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
        $query = trim($query);
        $key = $this->key();

        if (! $this->supports($type) || $key === null || $query === '') {
            return [];
        }

        $payload = $this->client()->get(self::BASE_URL.'/search/movie', [
            'api_key' => $key,
            'query' => $query,
            'language' => $this->language(),
            'include_adult' => 'false',
        ])->json();

        $results = is_array($payload) && is_array($payload['results'] ?? null)
            ? $payload['results']
            : [];

        $candidates = [];

        foreach ($results as $result) {
            $candidate = is_array($result) ? $this->candidate($result) : null;

            if ($candidate !== null) {
                $candidates[] = $candidate;
            }
        }

        return $candidates;
    }

    public function lookup(MediaType $type, string $externalId): ?MediaCandidate
    {
        $externalId = trim($externalId);
        $key = $this->key();

        if (! $this->supports($type) || $key === null || $externalId === '') {
            return null;
        }

        $payload = $this->client()->get(
            self::BASE_URL.'/movie/'.rawurlencode($externalId),
            [
                'api_key' => $key,
                'language' => $this->language(),
                'append_to_response' => 'credits',
            ],
        )->json();

        return is_array($payload) ? $this->candidate($payload) : null;
    }

    private function client(): PendingRequest
    {
        $client = Http::timeout((int) config('media.http.timeout'))->acceptJson();
        $userAgent = $this->stringValue(config('media.http.user_agent'));

        return $userAgent === null ? $client : $client->withUserAgent($userAgent);
    }

    private function key(): ?string
    {
        return $this->stringValue(config('media.tmdb.key'));
    }

    private function language(): string
    {
        return $this->stringValue(config('media.tmdb.language')) ?? 'es-AR';
    }

    /**
     * Normalize one TMDB movie object (search row or details payload).
     *
     * @param  array<string, mixed>  $result
     */
    private function candidate(array $result): ?MediaCandidate
    {
        $externalId = $this->identifier($result['id'] ?? null);
        $title = $this->stringValue($result['title'] ?? null);

        if ($externalId === null || $title === null) {
            return null;
        }

        $metadata = [];

        if (is_numeric($result['runtime'] ?? null) && (int) $result['runtime'] > 0) {
            $metadata['runtime'] = (int) $result['runtime'];
        }

        return new MediaCandidate(
            type: MediaType::Movie,
            source: MediaSource::Tmdb,
            externalId: $externalId,
            title: $title,
            originalTitle: $this->stringValue($result['original_title'] ?? null),
            year: $this->year($result['release_date'] ?? null),
            creator: $this->director($result['credits']['crew'] ?? null),
            synopsis: $this->stringValue($result['overview'] ?? null),
            coverUrl: $this->coverUrl($result['poster_path'] ?? null),
            genres: $this->genres($result),
            totalUnits: 1,
            metadata: $metadata,
        );
    }

    private function identifier(mixed $value): ?string
    {
        if (is_int($value)) {
            return $value > 0 ? (string) $value : null;
        }

        return is_string($value) && ctype_digit(trim($value)) ? trim($value) : null;
    }

    private function year(mixed $releaseDate): ?int
    {
        if (! is_string($releaseDate)) {
            return null;
        }

        $year = substr(trim($releaseDate), 0, 4);

        return strlen($year) === 4 && ctype_digit($year) ? (int) $year : null;
    }

    private function coverUrl(mixed $posterPath): ?string
    {
        $posterPath = $this->stringValue($posterPath);

        return $posterPath === null ? null : self::IMAGE_URL.'/'.ltrim($posterPath, '/');
    }

    /**
     * Details payloads carry named genres; search rows only carry ids.
     *
     * @param  array<string, mixed>  $result
     * @return array<int, string>
     */
    private function genres(array $result): array
    {
        $named = [];

        foreach ((array) ($result['genres'] ?? []) as $genre) {
            $name = is_array($genre) ? $this->stringValue($genre['name'] ?? null) : null;

            if ($name !== null) {
                $named[] = $name;
            }
        }

        if ($named !== []) {
            return array_values(array_unique($named));
        }

        $resolved = [];

        foreach ((array) ($result['genre_ids'] ?? []) as $genreId) {
            if (! is_numeric($genreId)) {
                continue;
            }

            $name = self::GENRES[(int) $genreId] ?? null;

            if ($name !== null) {
                $resolved[] = $name;
            }
        }

        return array_values(array_unique($resolved));
    }

    private function director(mixed $crew): ?string
    {
        if (! is_array($crew)) {
            return null;
        }

        foreach ($crew as $member) {
            if (! is_array($member) || ($member['job'] ?? null) !== 'Director') {
                continue;
            }

            $name = $this->stringValue($member['name'] ?? null);

            if ($name !== null) {
                return $name;
            }
        }

        return null;
    }

    private function stringValue(mixed $value): ?string
    {
        if (! is_string($value)) {
            return null;
        }

        $value = trim($value);

        return $value === '' ? null : $value;
    }
}
