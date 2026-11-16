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
 * MusicBrainz adapter for albums.
 *
 * MusicBrainz is keyless but requires an identifying User-Agent, which comes
 * from config. Release groups (not releases) are the album-level entity, so
 * both search and lookup hit `/ws/2/release-group`. Covers are not probed:
 * the Cover Art Archive URL is built from the release-group MBID and the front
 * end simply renders no image when the archive has no file for it. A malformed
 * payload yields an empty list / null; genuine transport failures bubble up so
 * MediaSourceManager can report the source as failed.
 */
final class MusicBrainzSource implements MediaProvider
{
    private const BASE_URL = 'https://musicbrainz.org/ws/2/release-group';

    private const COVER_URL = 'https://coverartarchive.org/release-group';

    public function source(): MediaSource
    {
        return MediaSource::MusicBrainz;
    }

    public function supports(MediaType $type): bool
    {
        return $type === MediaType::Album;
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

        $payload = $this->client()->get(self::BASE_URL.'/', [
            'query' => 'releasegroup:"'.$this->escape($query).'" AND primarytype:album',
            'fmt' => 'json',
            'limit' => 10,
        ])->json();

        $groups = is_array($payload) && is_array($payload['release-groups'] ?? null)
            ? $payload['release-groups']
            : [];

        $candidates = [];

        foreach ($groups as $group) {
            if (! is_array($group) || ! $this->isAlbum($group)) {
                continue;
            }

            $candidate = $this->candidate($group);

            if ($candidate !== null) {
                $candidates[] = $candidate;
            }
        }

        return $candidates;
    }

    public function lookup(MediaType $type, string $externalId): ?MediaCandidate
    {
        $externalId = trim($externalId);

        if (! $this->supports($type) || $externalId === '') {
            return null;
        }

        $payload = $this->client()->get(
            self::BASE_URL.'/'.rawurlencode($externalId),
            [
                'inc' => 'artist-credits',
                'fmt' => 'json',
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

    /**
     * Normalize one release-group object (search row or lookup payload).
     *
     * The track count lives on the releases, not on the release group, so
     * totalUnits stays null and the user fills it in when adding the album.
     *
     * @param  array<string, mixed>  $group
     */
    private function candidate(array $group): ?MediaCandidate
    {
        $externalId = $this->stringValue($group['id'] ?? null);
        $title = $this->stringValue($group['title'] ?? null);

        if ($externalId === null || $title === null) {
            return null;
        }

        return new MediaCandidate(
            type: MediaType::Album,
            source: MediaSource::MusicBrainz,
            externalId: $externalId,
            title: $title,
            year: $this->year($group['first-release-date'] ?? null),
            creator: $this->artist($group['artist-credit'] ?? null),
            coverUrl: self::COVER_URL.'/'.rawurlencode($externalId).'/front-250',
        );
    }

    private function year(mixed $releaseDate): ?int
    {
        if (! is_string($releaseDate)) {
            return null;
        }

        $year = substr(trim($releaseDate), 0, 4);

        return strlen($year) === 4 && ctype_digit($year) ? (int) $year : null;
    }

    /**
     * The search query already asks for albums, but MusicBrainz can still
     * return the odd single or EP, so non-album primary types are dropped
     * defensively. Rows without a primary type are kept: the search response
     * normally includes it, and a missing value is not proof of a mismatch.
     *
     * @param  array<string, mixed>  $group
     */
    private function isAlbum(array $group): bool
    {
        $primaryType = $this->stringValue($group['primary-type'] ?? null);

        return $primaryType === null || mb_strtolower($primaryType) === 'album';
    }

    /**
     * The credited act is the first artist-credit entry; joined guests are
     * ignored because the album is attributed to its main artist.
     */
    private function artist(mixed $credit): ?string
    {
        if (! is_array($credit)) {
            return null;
        }

        $first = $credit[0] ?? null;

        return is_array($first) ? $this->stringValue($first['name'] ?? null) : null;
    }

    /**
     * Escape a term for the MusicBrainz Lucene query so a quote in the user
     * input cannot break out of the quoted phrase.
     */
    private function escape(string $query): string
    {
        return str_replace(['\\', '"'], ['\\\\', '\\"'], $query);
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
