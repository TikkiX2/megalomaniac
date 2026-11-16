<?php

declare(strict_types=1);

namespace App\Media\Sources;

use App\Media\Contracts\MediaProvider;
use App\Media\Data\MediaCandidate;
use App\Media\Enums\MediaSource;
use App\Media\Enums\MediaType;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

/**
 * IGDB adapter for games.
 *
 * IGDB authenticates with a Twitch application token, so the OAuth token is
 * fetched once and cached under `media:igdb:token` for ~50 days; a missing
 * client id/secret short-circuits before any HTTP call. A token revoked or
 * expired before its TTL is detected on the first auth failure, evicted and
 * re-exchanged once. Queries use IGDB's APICalypse DSL, which is sent as a raw
 * body: the search term is escaped and wrapped in double quotes so free text
 * cannot inject clauses. A malformed payload yields an empty list / null while
 * genuine transport failures bubble up so MediaSourceManager can report IGDB
 * as failed.
 *
 * Games are counted in hours, which IGDB does not report, so totalUnits stays
 * null and the user fills it in.
 */
final class IgdbSource implements MediaProvider
{
    private const TOKEN_URL = 'https://id.twitch.tv/oauth2/token';

    private const GAMES_URL = 'https://api.igdb.com/v4/games';

    private const TOKEN_CACHE_KEY = 'media:igdb:token';

    private const TOKEN_TTL_DAYS = 50;

    private const LIMIT = 10;

    private const FIELDS = 'name,first_release_date,cover.url,summary,genres.name,platforms.name,involved_companies.company.name,involved_companies.developer,slug';

    public function source(): MediaSource
    {
        return MediaSource::Igdb;
    }

    public function supports(MediaType $type): bool
    {
        return $type === MediaType::Game;
    }

    /**
     * @return array<int, MediaCandidate>
     */
    public function search(MediaType $type, string $query): array
    {
        $query = trim($query);
        $credentials = $this->credentials();

        if (! $this->supports($type) || $query === '' || $credentials === null) {
            return [];
        }

        $rows = $this->fetch(sprintf(
            "search \"%s\";\nfields %s;\nlimit %d;",
            $this->escape($query),
            self::FIELDS,
            self::LIMIT,
        ), $credentials);

        $candidates = [];

        foreach ($rows as $row) {
            $candidate = is_array($row) ? $this->candidate($row) : null;

            if ($candidate !== null) {
                $candidates[] = $candidate;
            }
        }

        return $candidates;
    }

    public function lookup(MediaType $type, string $externalId): ?MediaCandidate
    {
        $externalId = $this->identifier(trim($externalId));
        $credentials = $this->credentials();

        if (! $this->supports($type) || $externalId === null || $credentials === null) {
            return null;
        }

        $rows = $this->fetch(sprintf(
            "where id = %s;\nfields %s;\nlimit 1;",
            $externalId,
            self::FIELDS,
        ), $credentials);

        $row = $rows[0] ?? null;

        return is_array($row) ? $this->candidate($row) : null;
    }

    /**
     * Send one APICalypse query and return its raw result rows.
     *
     * IGDB answers with a JSON array; anything else (an error object, a string
     * body or an empty payload) is treated as malformed and yields no rows.
     *
     * A cached token can be revoked or expire before its TTL, so an auth
     * failure (an unauthorized/forbidden status or an IGDB error object)
     * invalidates the cache entry and retries exactly once with a freshly
     * exchanged token. A valid empty list or any other malformed payload is
     * never retried: the request itself succeeded.
     *
     * @param  array{client_id: string, client_secret: string}  $credentials
     * @return array<int, mixed>
     */
    private function fetch(string $body, array $credentials): array
    {
        $token = $this->token($credentials);

        if ($token === null) {
            return [];
        }

        $response = $this->query($body, $credentials, $token);

        if (! $this->isAuthFailure($response)) {
            return $this->rows($response);
        }

        Cache::forget(self::TOKEN_CACHE_KEY);

        $refreshed = $this->token($credentials);

        if ($refreshed === null) {
            return [];
        }

        $retried = $this->query($body, $credentials, $refreshed);

        return $this->isAuthFailure($retried) ? [] : $this->rows($retried);
    }

    /**
     * One signed APICalypse request against the games endpoint.
     *
     * @param  array{client_id: string, client_secret: string}  $credentials
     */
    private function query(string $body, array $credentials, string $token): Response
    {
        return $this->client()
            ->withHeaders([
                'Client-ID' => $credentials['client_id'],
                'Authorization' => 'Bearer '.$token,
            ])
            ->withBody($body, 'text/plain')
            ->post(self::GAMES_URL);
    }

    /**
     * Whether IGDB rejected the request as unauthenticated.
     *
     * IGDB usually answers 401 with `{"message": "..."}` but can ship the same
     * error object with a 2xx status, so a successful non-list payload that
     * carries a `message` is treated as an auth failure too. Non-auth error
     * statuses (rate limits, server errors) are left alone: retrying them would
     * just burn the single retry on an outage.
     */
    private function isAuthFailure(Response $response): bool
    {
        if (in_array($response->status(), [401, 403], true)) {
            return true;
        }

        if (! $response->successful()) {
            return false;
        }

        $payload = $response->json();

        return is_array($payload)
            && ! array_is_list($payload)
            && $this->stringValue($payload['message'] ?? null) !== null;
    }

    /**
     * @return array<int, mixed>
     */
    private function rows(Response $response): array
    {
        $payload = $response->json();

        return is_array($payload) && array_is_list($payload) ? $payload : [];
    }

    /**
     * Twitch application token, read from cache when possible.
     *
     * Only a real token is written to the cache: caching a failed exchange
     * would keep a transient outage alive for the whole TTL.
     *
     * @param  array{client_id: string, client_secret: string}  $credentials
     */
    private function token(array $credentials): ?string
    {
        $cached = Cache::get(self::TOKEN_CACHE_KEY);

        if (is_string($cached) && trim($cached) !== '') {
            return trim($cached);
        }

        $payload = $this->client()->asForm()->post(self::TOKEN_URL, [
            'client_id' => $credentials['client_id'],
            'client_secret' => $credentials['client_secret'],
            'grant_type' => 'client_credentials',
        ])->json();

        $token = is_array($payload) ? $this->stringValue($payload['access_token'] ?? null) : null;

        if ($token === null) {
            return null;
        }

        Cache::put(self::TOKEN_CACHE_KEY, $token, now()->addDays(self::TOKEN_TTL_DAYS));

        return $token;
    }

    private function client(): PendingRequest
    {
        $client = Http::timeout((int) config('media.http.timeout'))->acceptJson();
        $userAgent = $this->stringValue(config('media.http.user_agent'));

        return $userAgent === null ? $client : $client->withUserAgent($userAgent);
    }

    /**
     * @return array{client_id: string, client_secret: string}|null
     */
    private function credentials(): ?array
    {
        $clientId = $this->stringValue(config('media.igdb.client_id'));
        $clientSecret = $this->stringValue(config('media.igdb.client_secret'));

        if ($clientId === null || $clientSecret === null) {
            return null;
        }

        return ['client_id' => $clientId, 'client_secret' => $clientSecret];
    }

    /**
     * APICalypse string literal escaping: backslashes first, then quotes, so a
     * term such as `dune "messiah"` cannot close the quoted search value.
     */
    private function escape(string $term): string
    {
        return str_replace(['\\', '"'], ['\\\\', '\\"'], $term);
    }

    /**
     * Normalize one IGDB game object (search row or lookup payload).
     *
     * IGDB reports no duration for games, so totalUnits is left null; the
     * platforms are kept in metadata because they are not genres.
     *
     * @param  array<string, mixed>  $row
     */
    private function candidate(array $row): ?MediaCandidate
    {
        $externalId = $this->identifier($row['id'] ?? null);
        $title = $this->stringValue($row['name'] ?? null);

        if ($externalId === null || $title === null) {
            return null;
        }

        $metadata = [];
        $platforms = $this->namedList($row['platforms'] ?? null);

        if ($platforms !== []) {
            $metadata['platforms'] = $platforms;
        }

        $slug = $this->stringValue($row['slug'] ?? null);

        if ($slug !== null) {
            $metadata['slug'] = $slug;
        }

        return new MediaCandidate(
            type: MediaType::Game,
            source: MediaSource::Igdb,
            externalId: $externalId,
            title: $title,
            year: $this->year($row['first_release_date'] ?? null),
            creator: $this->developer($row['involved_companies'] ?? null),
            synopsis: $this->stringValue($row['summary'] ?? null),
            coverUrl: $this->coverUrl($row['cover'] ?? null),
            genres: $this->namedList($row['genres'] ?? null),
            metadata: $metadata,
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
     * IGDB release dates are unix timestamps in UTC; only plausible years are
     * trusted because unannounced games ship TBA placeholders.
     */
    private function year(mixed $value): ?int
    {
        if (! is_numeric($value)) {
            return null;
        }

        $timestamp = (int) $value;

        if ($timestamp <= 0) {
            return null;
        }

        $year = (int) gmdate('Y', $timestamp);

        return $year >= 1950 && $year <= (int) gmdate('Y') + 5 ? $year : null;
    }

    /**
     * The credited creator is the first company flagged as developer; the
     * publisher entry is ignored because the work belongs to its studio.
     */
    private function developer(mixed $companies): ?string
    {
        if (! is_array($companies)) {
            return null;
        }

        foreach ($companies as $company) {
            if (! is_array($company) || ($company['developer'] ?? false) !== true) {
                continue;
            }

            $name = is_array($company['company'] ?? null)
                ? $this->stringValue($company['company']['name'] ?? null)
                : null;

            if ($name !== null) {
                return $name;
            }
        }

        return null;
    }

    /**
     * IGDB exposes covers as protocol-relative `//images.igdb.com/...` URLs;
     * the thumbnail segment is normalized to the larger `t_cover_big` size the
     * library grid relies on.
     */
    private function coverUrl(mixed $cover): ?string
    {
        $url = is_array($cover) ? $this->stringValue($cover['url'] ?? null) : null;

        if ($url === null) {
            return null;
        }

        if (str_starts_with($url, '//')) {
            $url = 'https:'.$url;
        }

        $normalized = (string) preg_replace(
            '#/upload/(?:t_[a-z0-9_]+/)?#i',
            '/upload/t_cover_big/',
            $url,
            1,
        );

        return $this->stringValue($normalized);
    }

    /**
     * Names of a `[{ name: '…' }]` list, de-duplicated and kept in source
     * order. Used for both genres and platforms.
     *
     * @return array<int, string>
     */
    private function namedList(mixed $entries): array
    {
        if (! is_array($entries)) {
            return [];
        }

        $names = [];

        foreach ($entries as $entry) {
            $name = is_array($entry) ? $this->stringValue($entry['name'] ?? null) : null;

            if ($name === null || in_array($name, $names, true)) {
                continue;
            }

            $names[] = $name;
        }

        return $names;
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
