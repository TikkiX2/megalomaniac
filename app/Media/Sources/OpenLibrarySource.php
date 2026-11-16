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
 * Open Library adapter for books.
 *
 * Open Library is keyless, so only a blank query or an unsupported type stops
 * the request. Search returns work docs whose `key` is `/works/OL…W`; the
 * prefix is stripped because the rest of the app stores the bare work id and
 * rebuilds the URL through MediaSource::externalUrl(). A malformed payload
 * yields an empty list / null, while genuine transport failures bubble up so
 * MediaSourceManager can report Open Library as failed.
 */
final class OpenLibrarySource implements MediaProvider
{
    private const SEARCH_URL = 'https://openlibrary.org/search.json';

    private const WORKS_URL = 'https://openlibrary.org/works';

    private const COVER_URL = 'https://covers.openlibrary.org/b/id';

    private const FIELDS = 'key,title,author_name,first_publish_year,cover_i,number_of_pages_median,subject';

    private const LIMIT = 10;

    private const WORKS_PREFIX = '/works/';

    /**
     * Guards matching the import validation: at most 20 genres, 60 characters
     * each. Open Library subjects are free-form and often far longer, so they
     * are trimmed here instead of failing validation on the way in.
     */
    private const GENRE_LIMIT = 20;

    private const GENRE_MAX_LENGTH = 60;

    public function source(): MediaSource
    {
        return MediaSource::OpenLibrary;
    }

    public function supports(MediaType $type): bool
    {
        return $type === MediaType::Book;
    }

    /**
     * @return array<int, MediaCandidate>
     */
    public function search(MediaType $type, string $query): array
    {
        $query = trim($query);

        if (! $this->supports($type) || $query === '') {
            return [];
        }

        $payload = $this->client()->get(self::SEARCH_URL, [
            'q' => $query,
            'limit' => self::LIMIT,
            'fields' => self::FIELDS,
        ])->json();

        $docs = is_array($payload) && is_array($payload['docs'] ?? null)
            ? $payload['docs']
            : [];

        $candidates = [];

        foreach ($docs as $doc) {
            $candidate = is_array($doc) ? $this->candidate($doc) : null;

            if ($candidate !== null) {
                $candidates[] = $candidate;
            }
        }

        return $candidates;
    }

    public function lookup(MediaType $type, string $externalId): ?MediaCandidate
    {
        $externalId = $this->workId($externalId);

        if (! $this->supports($type) || $externalId === null) {
            return null;
        }

        $payload = $this->client()->get(
            self::WORKS_URL.'/'.rawurlencode($externalId).'.json',
        )->json();

        return is_array($payload) ? $this->candidate($payload) : null;
    }

    private function client(): PendingRequest
    {
        $client = Http::timeout((int) config('media.http.timeout'))->acceptJson();
        $userAgent = $this->stringValue(config('media.http.user_agent'));

        return $userAgent === null ? $client : $client->withUserAgent($userAgent);
    }

    /**
     * Normalize one Open Library object: a `/search.json` doc or a work
     * payload from `/works/{id}.json`.
     *
     * Works carry covers as a `covers` id list and their date as
     * `first_publish_date`, whereas search docs expose `cover_i` and
     * `first_publish_year`, so both spellings are read here. Works only
     * reference their authors by key and omit a page count, so lookup
     * candidates keep creator and totalUnits null.
     *
     * @param  array<string, mixed>  $doc
     */
    private function candidate(array $doc): ?MediaCandidate
    {
        $externalId = $this->keyId($doc['key'] ?? null);
        $title = $this->stringValue($doc['title'] ?? null);

        if ($externalId === null || $title === null) {
            return null;
        }

        return new MediaCandidate(
            type: MediaType::Book,
            source: MediaSource::OpenLibrary,
            externalId: $externalId,
            title: $title,
            year: $this->year($doc['first_publish_year'] ?? null)
                ?? $this->yearFromDate($doc['first_publish_date'] ?? null),
            creator: $this->author($doc['author_name'] ?? null),
            coverUrl: $this->coverUrl($doc),
            genres: $this->genres($doc),
            totalUnits: $this->pages($doc['number_of_pages_median'] ?? null),
        );
    }

    /**
     * Bare work id of a search doc key such as `/works/OL123W`.
     *
     * Ids are prefixed because MediaSource::externalUrl() rebuilds the
     * canonical `/works/{id}` URL, so a key from another entity family is not
     * a usable identifier here.
     */
    private function keyId(mixed $key): ?string
    {
        $key = $this->stringValue($key);

        if ($key === null) {
            return null;
        }

        if (str_starts_with($key, ltrim(self::WORKS_PREFIX, '/'))) {
            $key = '/'.$key;
        }

        if (! str_starts_with($key, self::WORKS_PREFIX)) {
            return null;
        }

        $id = trim(substr($key, strlen(self::WORKS_PREFIX)), '/');

        return $id === '' || str_contains($id, '/') ? null : $id;
    }

    /**
     * Accept either a bare id or a full `/works/{id}` key for lookups, since
     * callers may paste the canonical work URL path.
     */
    private function workId(mixed $value): ?string
    {
        $value = $this->stringValue($value);

        if ($value === null) {
            return null;
        }

        if (str_starts_with($value, self::WORKS_PREFIX)) {
            $value = substr($value, strlen(self::WORKS_PREFIX));
        }

        $value = trim($value, '/');

        return $value === '' || str_contains($value, '/') ? null : $value;
    }

    /**
     * Only 4-digit publication years are trusted; Open Library also ships
     * partial values such as `196` in its bulk data.
     */
    private function year(mixed $value): ?int
    {
        if (! is_numeric($value)) {
            return null;
        }

        $year = (int) $value;

        return $year >= 1000 && $year <= (int) date('Y') + 1 ? $year : null;
    }

    private function yearFromDate(mixed $date): ?int
    {
        if (! is_string($date)) {
            return null;
        }

        $year = substr(trim($date), 0, 4);

        return strlen($year) === 4 && ctype_digit($year) ? (int) $year : null;
    }

    /**
     * Covers are served by id; the work payload lists them in `covers` while
     * search docs use `cover_i`. No id means no cover, not a broken URL.
     *
     * @param  array<string, mixed>  $doc
     */
    private function coverUrl(array $doc): ?string
    {
        $coverId = $this->numericId($doc['cover_i'] ?? null);

        if ($coverId === null) {
            $covers = $doc['covers'] ?? null;
            $coverId = is_array($covers) ? $this->numericId(reset($covers)) : null;
        }

        return $coverId === null ? null : self::COVER_URL.'/'.$coverId.'-L.jpg';
    }

    private function numericId(mixed $value): ?int
    {
        if (! is_numeric($value) || (int) $value <= 0) {
            return null;
        }

        return (int) $value;
    }

    private function pages(mixed $value): ?int
    {
        return is_numeric($value) && (int) $value > 0 ? (int) $value : null;
    }

    /**
     * The credited author is the first `author_name` entry; co-authors are
     * ignored because the book is attributed to its main author.
     */
    private function author(mixed $authors): ?string
    {
        if (! is_array($authors)) {
            return null;
        }

        $first = $authors[0] ?? null;

        return $this->stringValue($first);
    }

    /**
     * Subjects become genres in source order, de-duplicated and clamped to the
     * import limits (20 unique subjects, 60 characters each). Truncation runs
     * before de-duplication so two long subjects sharing a 60-character prefix
     * cannot slip through as duplicates.
     *
     * @param  array<string, mixed>  $doc
     * @return array<int, string>
     */
    private function genres(array $doc): array
    {
        $raw = $doc['subject'] ?? $doc['subjects'] ?? null;

        if (! is_array($raw)) {
            return [];
        }

        $genres = [];

        foreach ($raw as $subject) {
            $genre = $this->stringValue($subject);

            if ($genre === null) {
                continue;
            }

            $genre = trim(mb_substr($genre, 0, self::GENRE_MAX_LENGTH));

            if ($genre === '' || in_array($genre, $genres, true)) {
                continue;
            }

            $genres[] = $genre;

            if (count($genres) === self::GENRE_LIMIT) {
                break;
            }
        }

        return $genres;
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
