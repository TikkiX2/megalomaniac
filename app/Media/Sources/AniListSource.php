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
 * AniList adapter for anime and manga.
 *
 * AniList exposes a single GraphQL endpoint, so anime and manga share one
 * operation and differ only by the `$type` variable (ANIME / MANGA). The
 * adapter is keyless and rate limited, so an error body or a 429 is treated as
 * a malformed payload and yields an empty list / null; genuine transport
 * failures bubble up so MediaSourceManager can report AniList as failed.
 *
 * Titles are resolved by preference (english, romaji, native) because the UI
 * shows english when AniList has it; the romaji spelling is kept as
 * `originalTitle`. Progress totals follow the media type: episodes for anime,
 * chapters for manga.
 */
final class AniListSource implements MediaProvider
{
    private const ENDPOINT = 'https://graphql.anilist.co';

    private const LIMIT = 10;

    private const FIELDS = <<<'GRAPHQL'
        id
        title { romaji english native }
        startDate { year }
        episodes
        chapters
        coverImage { large }
        description(asHtml: false)
        genres
        studios(isMain: true) { nodes { name } }
        GRAPHQL;

    private const SEARCH_QUERY = 'query ($search: String, $type: MediaType) { Page(perPage: %d) { media(search: $search, type: $type, isAdult: false) { %s } } }';

    private const LOOKUP_QUERY = 'query ($id: Int, $type: MediaType) { Media(id: $id, type: $type, isAdult: false) { %s } }';

    public function source(): MediaSource
    {
        return MediaSource::AniList;
    }

    public function supports(MediaType $type): bool
    {
        return $type === MediaType::Anime || $type === MediaType::Manga;
    }

    /**
     * @return array<int, MediaCandidate>
     */
    public function search(MediaType $type, string $query): array
    {
        $query = trim($query);
        $graphType = $this->graphType($type);

        if ($graphType === null || $query === '') {
            return [];
        }

        $payload = $this->client()->post(self::ENDPOINT, [
            'query' => sprintf(self::SEARCH_QUERY, self::LIMIT, $this->fields()),
            'variables' => ['search' => $query, 'type' => $graphType],
        ])->json();

        $data = is_array($payload) ? ($payload['data'] ?? null) : null;
        $page = is_array($data) ? ($data['Page'] ?? null) : null;
        $rows = is_array($page) && is_array($page['media'] ?? null) ? $page['media'] : [];

        $candidates = [];

        foreach ($rows as $row) {
            $candidate = is_array($row) ? $this->candidate($row, $type) : null;

            if ($candidate !== null) {
                $candidates[] = $candidate;
            }
        }

        return $candidates;
    }

    public function lookup(MediaType $type, string $externalId): ?MediaCandidate
    {
        $externalId = $this->identifier(trim($externalId));
        $graphType = $this->graphType($type);

        if ($externalId === null || $graphType === null) {
            return null;
        }

        $payload = $this->client()->post(self::ENDPOINT, [
            'query' => sprintf(self::LOOKUP_QUERY, $this->fields()),
            'variables' => ['id' => (int) $externalId, 'type' => $graphType],
        ])->json();

        $data = is_array($payload) ? ($payload['data'] ?? null) : null;
        $media = is_array($data) && is_array($data['Media'] ?? null) ? $data['Media'] : null;

        return $media === null ? null : $this->candidate($media, $type);
    }

    private function client(): PendingRequest
    {
        $client = Http::timeout((int) config('media.http.timeout'))->acceptJson();
        $userAgent = $this->stringValue(config('media.http.user_agent'));

        return $userAgent === null ? $client : $client->withUserAgent($userAgent);
    }

    /**
     * The two operations share one field selection so search and lookup cannot
     * drift apart; it is collapsed to a single line for the query string.
     */
    private function fields(): string
    {
        return str_replace("\n", ' ', self::FIELDS);
    }

    /**
     * AniList enum value for a supported media type, null when unsupported so
     * the caller can short-circuit before touching the network.
     */
    private function graphType(MediaType $type): ?string
    {
        return match ($type) {
            MediaType::Anime => 'ANIME',
            MediaType::Manga => 'MANGA',
            default => null,
        };
    }

    /**
     * Normalize one AniList media object (search row or lookup payload).
     *
     * @param  array<string, mixed>  $media
     */
    private function candidate(array $media, MediaType $type): ?MediaCandidate
    {
        $externalId = $this->identifier($media['id'] ?? null);
        $title = $this->titles($media['title'] ?? null);
        $startDate = is_array($media['startDate'] ?? null) ? $media['startDate'] : [];

        if ($externalId === null || $title === null) {
            return null;
        }

        return new MediaCandidate(
            type: $type,
            source: MediaSource::AniList,
            externalId: $externalId,
            title: $title['title'],
            originalTitle: $title['romaji'],
            year: $this->year($startDate['year'] ?? null),
            creator: $this->studio($media['studios'] ?? null),
            synopsis: $this->synopsis($media['description'] ?? null),
            coverUrl: $this->coverUrl($media['coverImage'] ?? null),
            genres: $this->genres($media['genres'] ?? null),
            totalUnits: $this->totalUnits($media, $type),
        );
    }

    private function identifier(mixed $value): ?string
    {
        if (is_int($value)) {
            return $value > 0 ? (string) $value : null;
        }

        if (! is_string($value) || ! ctype_digit(trim($value))) {
            return null;
        }

        $id = trim($value);

        return (int) $id > 0 ? $id : null;
    }

    /**
     * AniList ships up to three title spellings; the UI shows english when it
     * exists, then romaji, then the native title. Regardless of which one wins,
     * the romaji spelling is the original title.
     *
     * @return array{title: string, romaji: ?string}|null
     */
    private function titles(mixed $title): ?array
    {
        if (! is_array($title)) {
            return null;
        }

        $romaji = $this->stringValue($title['romaji'] ?? null);

        $resolved = $this->stringValue($title['english'] ?? null)
            ?? $romaji
            ?? $this->stringValue($title['native'] ?? null);

        return $resolved === null ? null : ['title' => $resolved, 'romaji' => $romaji];
    }

    /**
     * The credited creator is the first main studio, which AniList already
     * filters with `isMain: true`; co-producers are ignored because the work is
     * attributed to its lead studio.
     */
    private function studio(mixed $studios): ?string
    {
        if (! is_array($studios) || ! is_array($studios['nodes'] ?? null)) {
            return null;
        }

        $first = $studios['nodes'][0] ?? null;

        return is_array($first) ? $this->stringValue($first['name'] ?? null) : null;
    }

    /**
     * Descriptions arrive as HTML, so tags are stripped and entities decoded
     * before the text reaches the UI. `<br>` becomes a space instead of gluing
     * the surrounding words together.
     */
    private function synopsis(mixed $description): ?string
    {
        $description = $this->stringValue($description);

        if ($description === null) {
            return null;
        }

        $text = strip_tags((string) preg_replace('/<br\s*\/?>/i', ' ', $description));

        return $this->stringValue(html_entity_decode($text, ENT_QUOTES | ENT_HTML5, 'UTF-8'));
    }

    private function coverUrl(mixed $coverImage): ?string
    {
        return is_array($coverImage) ? $this->stringValue($coverImage['large'] ?? null) : null;
    }

    /**
     * AniList genres are curated labels, so they are only trimmed, de-duplicated
     * and kept in source order.
     *
     * @return array<int, string>
     */
    private function genres(mixed $genres): array
    {
        if (! is_array($genres)) {
            return [];
        }

        $resolved = [];

        foreach ($genres as $genre) {
            $genre = $this->stringValue($genre);

            if ($genre === null || in_array($genre, $resolved, true)) {
                continue;
            }

            $resolved[] = $genre;
        }

        return $resolved;
    }

    /**
     * Anime is counted in episodes and manga in chapters, which is exactly the
     * field AniList reports per type. Missing or non-positive counts (ongoing
     * works) stay null so the user can fill them in.
     *
     * @param  array<string, mixed>  $media
     */
    private function totalUnits(array $media, MediaType $type): ?int
    {
        $value = $type === MediaType::Manga
            ? ($media['chapters'] ?? null)
            : ($media['episodes'] ?? null);

        return is_numeric($value) && (int) $value > 0 ? (int) $value : null;
    }

    /**
     * Only plausible years are trusted: AniList reports null for unannounced
     * works and can ship partial values. The upper bound leaves room for
     * already-scheduled seasons.
     */
    private function year(mixed $value): ?int
    {
        if (! is_numeric($value)) {
            return null;
        }

        $year = (int) $value;

        return $year >= 1900 && $year <= (int) date('Y') + 5 ? $year : null;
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
