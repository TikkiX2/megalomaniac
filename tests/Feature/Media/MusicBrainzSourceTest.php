<?php

declare(strict_types=1);

use App\Media\Enums\MediaSource;
use App\Media\Enums\MediaType;
use App\Media\Enums\ProgressUnit;
use App\Media\Sources\MusicBrainzSource;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;

beforeEach(function () {
    config(['media.http.user_agent' => 'MegalomaniacMedia/1.0 (+uso personal)']);
});

/**
 * Decoded query string of a recorded request.
 *
 * @return array<string, mixed>
 */
function musicBrainzQueryParams(Request $request): array
{
    parse_str((string) parse_url($request->url(), PHP_URL_QUERY), $params);

    return $params;
}

it('maps musicbrainz release groups to album candidates', function () {
    Http::fake([
        'musicbrainz.org/ws/2/release-group/*' => Http::response(['release-groups' => [
            [
                'id' => 'f5093c06-23e3-404f-aeaa-40f72885ee3a',
                'title' => 'Random Access Memories',
                'first-release-date' => '2013-05-17',
                'primary-type' => 'Album',
                'artist-credit' => [['name' => 'Daft Punk', 'joinphrase' => '']],
            ],
            [
                'id' => 'a1b2c3d4-0000-4000-8000-000000000000',
                'title' => 'Discovery',
                'first-release-date' => '2001-03-12',
                'primary-type' => 'Album',
                'artist-credit' => [
                    ['name' => 'Daft Punk', 'joinphrase' => ' feat. '],
                    ['name' => 'Romanthony'],
                ],
            ],
        ]], 200),
    ]);

    $candidates = (new MusicBrainzSource)->search(MediaType::Album, 'daft punk');

    expect($candidates)->toHaveCount(2)
        ->and($candidates[0]->type)->toBe(MediaType::Album)
        ->and($candidates[0]->source)->toBe(MediaSource::MusicBrainz)
        ->and($candidates[0]->externalId)->toBe('f5093c06-23e3-404f-aeaa-40f72885ee3a')
        ->and($candidates[0]->title)->toBe('Random Access Memories')
        ->and($candidates[0]->year)->toBe(2013)
        ->and($candidates[0]->creator)->toBe('Daft Punk')
        ->and($candidates[0]->coverUrl)->toBe('https://coverartarchive.org/release-group/f5093c06-23e3-404f-aeaa-40f72885ee3a/front-250')
        ->and($candidates[0]->progressUnit)->toBe(ProgressUnit::Tracks)
        ->and($candidates[0]->totalUnits)->toBeNull()
        ->and($candidates[0]->metadata)->toBe([])
        ->and($candidates[1]->externalId)->toBe('a1b2c3d4-0000-4000-8000-000000000000')
        ->and($candidates[1]->title)->toBe('Discovery')
        ->and($candidates[1]->year)->toBe(2001)
        ->and($candidates[1]->creator)->toBe('Daft Punk');
});

it('queries the release group endpoint with the configured user agent', function () {
    Http::fake(['musicbrainz.org/ws/2/release-group/*' => Http::response(['release-groups' => []], 200)]);

    (new MusicBrainzSource)->search(MediaType::Album, '  random access memories  ');

    Http::assertSent(function (Request $request): bool {
        $params = musicBrainzQueryParams($request);

        return $request->method() === 'GET'
            && str_starts_with($request->url(), 'https://musicbrainz.org/ws/2/release-group/?')
            && ($params['query'] ?? null) === 'releasegroup:"random access memories" AND primarytype:album'
            && ($params['fmt'] ?? null) === 'json'
            && ($params['limit'] ?? null) === '10'
            && $request->hasHeader('User-Agent', 'MegalomaniacMedia/1.0 (+uso personal)');
    });
});

it('escapes quotes so the lucene phrase stays closed', function () {
    Http::fake(['musicbrainz.org/ws/2/release-group/*' => Http::response(['release-groups' => []], 200)]);

    (new MusicBrainzSource)->search(MediaType::Album, 'say "hello" \\');

    Http::assertSent(function (Request $request): bool {
        $params = musicBrainzQueryParams($request);

        return ($params['query'] ?? null) === 'releasegroup:"say \\"hello\\" \\\\" AND primarytype:album';
    });
});

it('skips singles and eps but keeps rows without a primary type', function () {
    Http::fake(['musicbrainz.org/ws/2/release-group/*' => Http::response(['release-groups' => [
        [
            'id' => 'album-1',
            'title' => 'Random Access Memories',
            'first-release-date' => '2013-05-17',
            'primary-type' => 'Album',
            'artist-credit' => [['name' => 'Daft Punk']],
        ],
        [
            'id' => 'single-1',
            'title' => 'Get Lucky',
            'first-release-date' => '2013-04-19',
            'primary-type' => 'Single',
            'artist-credit' => [['name' => 'Daft Punk']],
        ],
        [
            'id' => 'ep-1',
            'title' => 'Alive 1997',
            'first-release-date' => '2001-10-01',
            'primary-type' => 'ep',
            'artist-credit' => [['name' => 'Daft Punk']],
        ],
        [
            'id' => 'untyped-1',
            'title' => 'Sin tipo primario',
            'first-release-date' => '1997-01-01',
            'primary-type' => null,
            'artist-credit' => [['name' => 'Daft Punk']],
        ],
        [
            'id' => 'untyped-2',
            'title' => 'Sin clave',
            'first-release-date' => '1998-01-01',
            'artist-credit' => [['name' => 'Daft Punk']],
        ],
    ]], 200)]);

    $candidates = (new MusicBrainzSource)->search(MediaType::Album, 'daft punk');

    expect(array_map(static fn ($candidate): string => $candidate->externalId, $candidates))
        ->toBe(['album-1', 'untyped-1', 'untyped-2']);
});

it('returns no candidates for a blank query without hitting the network', function () {
    Http::preventStrayRequests();

    expect((new MusicBrainzSource)->search(MediaType::Album, '   '))->toBe([]);

    Http::assertNothingSent();
});

it('only supports albums', function () {
    Http::preventStrayRequests();
    $source = new MusicBrainzSource;

    expect($source->source())->toBe(MediaSource::MusicBrainz)
        ->and($source->supports(MediaType::Album))->toBeTrue()
        ->and($source->supports(MediaType::Movie))->toBeFalse()
        ->and($source->supports(MediaType::Book))->toBeFalse()
        ->and($source->search(MediaType::Movie, 'dune'))->toBe([])
        ->and($source->lookup(MediaType::Movie, 'f5093c06-23e3-404f-aeaa-40f72885ee3a'))->toBeNull()
        ->and($source->lookup(MediaType::Album, '  '))->toBeNull();

    Http::assertNothingSent();
});

it('looks up a release group with artist credits', function () {
    Http::fake([
        'musicbrainz.org/ws/2/release-group/f5093c06-23e3-404f-aeaa-40f72885ee3a*' => Http::response([
            'id' => 'f5093c06-23e3-404f-aeaa-40f72885ee3a',
            'title' => 'Random Access Memories',
            'first-release-date' => '2013-05-17',
            'primary-type' => 'Album',
            'artist-credit' => [['name' => 'Daft Punk', 'joinphrase' => '']],
        ], 200),
    ]);

    $candidate = (new MusicBrainzSource)->lookup(MediaType::Album, 'f5093c06-23e3-404f-aeaa-40f72885ee3a');

    expect($candidate)->not->toBeNull()
        ->and($candidate->externalId)->toBe('f5093c06-23e3-404f-aeaa-40f72885ee3a')
        ->and($candidate->title)->toBe('Random Access Memories')
        ->and($candidate->year)->toBe(2013)
        ->and($candidate->creator)->toBe('Daft Punk')
        ->and($candidate->coverUrl)->toBe('https://coverartarchive.org/release-group/f5093c06-23e3-404f-aeaa-40f72885ee3a/front-250')
        ->and($candidate->progressUnit)->toBe(ProgressUnit::Tracks)
        ->and($candidate->totalUnits)->toBeNull();

    Http::assertSent(function (Request $request): bool {
        $params = musicBrainzQueryParams($request);

        return str_starts_with($request->url(), 'https://musicbrainz.org/ws/2/release-group/f5093c06-23e3-404f-aeaa-40f72885ee3a?')
            && ($params['inc'] ?? null) === 'artist-credits'
            && ($params['fmt'] ?? null) === 'json'
            && $request->hasHeader('User-Agent', 'MegalomaniacMedia/1.0 (+uso personal)');
    });
});

it('returns null for a malformed lookup payload', function () {
    Http::fake(['musicbrainz.org/ws/2/release-group/*' => Http::response([
        'id' => 'f5093c06-23e3-404f-aeaa-40f72885ee3a',
    ], 200)]);

    expect((new MusicBrainzSource)->lookup(MediaType::Album, 'f5093c06-23e3-404f-aeaa-40f72885ee3a'))->toBeNull();
});

it('returns null when lookup receives a non-json body', function () {
    Http::fake(['musicbrainz.org/ws/2/release-group/*' => Http::response('nope', 200)]);

    expect((new MusicBrainzSource)->lookup(MediaType::Album, 'f5093c06-23e3-404f-aeaa-40f72885ee3a'))->toBeNull();
});

it('returns an empty list for a malformed search payload', function () {
    Http::fake(['musicbrainz.org/ws/2/release-group/*' => Http::response(['release-groups' => 'nope'], 200)]);
    expect((new MusicBrainzSource)->search(MediaType::Album, 'daft punk'))->toBe([]);

    Http::fake(['musicbrainz.org/ws/2/release-group/*' => Http::response('nope', 200)]);
    expect((new MusicBrainzSource)->search(MediaType::Album, 'daft punk'))->toBe([]);
});

it('skips release groups without an id or title and tolerates unusable dates', function () {
    Http::fake(['musicbrainz.org/ws/2/release-group/*' => Http::response(['release-groups' => [
        ['title' => 'Sin id', 'artist-credit' => [['name' => 'Daft Punk']]],
        ['id' => 'only-id'],
        ['id' => 'sin-artista', 'title' => 'Sin artista', 'first-release-date' => ''],
        ['id' => 'fecha-corta', 'title' => 'Fecha corta', 'first-release-date' => '201', 'artist-credit' => 'nope'],
        ['id' => 'no-es-array'],
        'nope',
    ]], 200)]);

    $candidates = (new MusicBrainzSource)->search(MediaType::Album, 'x');

    expect($candidates)->toHaveCount(2)
        ->and($candidates[0]->externalId)->toBe('sin-artista')
        ->and($candidates[0]->year)->toBeNull()
        ->and($candidates[0]->creator)->toBeNull()
        ->and($candidates[0]->coverUrl)->toBe('https://coverartarchive.org/release-group/sin-artista/front-250')
        ->and($candidates[1]->externalId)->toBe('fecha-corta')
        ->and($candidates[1]->year)->toBeNull()
        ->and($candidates[1]->creator)->toBeNull();
});

it('lets transport failures bubble to the manager', function () {
    Http::fake(fn () => throw new ConnectionException('musicbrainz is down'));

    expect(fn () => (new MusicBrainzSource)->search(MediaType::Album, 'daft punk'))
        ->toThrow(ConnectionException::class);

    expect(fn () => (new MusicBrainzSource)->lookup(MediaType::Album, 'f5093c06-23e3-404f-aeaa-40f72885ee3a'))
        ->toThrow(ConnectionException::class);
});
