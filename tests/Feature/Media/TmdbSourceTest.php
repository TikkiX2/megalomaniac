<?php

declare(strict_types=1);

use App\Media\Enums\MediaSource;
use App\Media\Enums\MediaType;
use App\Media\Enums\ProgressUnit;
use App\Media\Sources\TmdbSource;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;

beforeEach(function () {
    config([
        'media.tmdb.key' => 'tmdb-test-key',
        'media.tmdb.language' => 'es-AR',
    ]);
});

/**
 * Decoded query string of a recorded request.
 *
 * @return array<string, mixed>
 */
function tmdbQueryParams(Request $request): array
{
    parse_str((string) parse_url($request->url(), PHP_URL_QUERY), $params);

    return $params;
}

it('maps tmdb search results to candidates', function () {
    Http::fake([
        'api.themoviedb.org/3/search/movie*' => Http::response(['results' => [[
            'id' => 693134, 'title' => 'Dune: Parte Dos', 'original_title' => 'Dune: Part Two',
            'release_date' => '2024-02-27', 'overview' => 'Paul Atreides...', 'poster_path' => '/poster.jpg',
            'genre_ids' => [878, 12],
        ]]], 200),
    ]);

    $candidates = (new TmdbSource)->search(MediaType::Movie, 'dune');

    expect($candidates)->toHaveCount(1)
        ->and($candidates[0]->type)->toBe(MediaType::Movie)
        ->and($candidates[0]->source)->toBe(MediaSource::Tmdb)
        ->and($candidates[0]->externalId)->toBe('693134')
        ->and($candidates[0]->title)->toBe('Dune: Parte Dos')
        ->and($candidates[0]->originalTitle)->toBe('Dune: Part Two')
        ->and($candidates[0]->year)->toBe(2024)
        ->and($candidates[0]->synopsis)->toBe('Paul Atreides...')
        ->and($candidates[0]->coverUrl)->toBe('https://image.tmdb.org/t/p/w500/poster.jpg')
        ->and($candidates[0]->genres)->toBe(['Ciencia ficción', 'Aventura'])
        ->and($candidates[0]->progressUnit)->toBe(ProgressUnit::Views)
        ->and($candidates[0]->totalUnits)->toBe(1);
});

it('sends the configured key, language and adult filter on search', function () {
    config(['media.tmdb.key' => 'clave-123', 'media.tmdb.language' => 'en-US']);

    Http::fake(['api.themoviedb.org/*' => Http::response(['results' => []], 200)]);

    (new TmdbSource)->search(MediaType::Movie, '  dune  ');

    Http::assertSent(function (Request $request): bool {
        $params = tmdbQueryParams($request);

        return $request->method() === 'GET'
            && str_starts_with($request->url(), 'https://api.themoviedb.org/3/search/movie?')
            && ($params['api_key'] ?? null) === 'clave-123'
            && ($params['query'] ?? null) === 'dune'
            && ($params['language'] ?? null) === 'en-US'
            && ($params['include_adult'] ?? null) === 'false';
    });
});

it('returns no candidates without an api key', function () {
    config(['media.tmdb.key' => null]);
    Http::preventStrayRequests();

    expect((new TmdbSource)->search(MediaType::Movie, 'dune'))->toBe([])
        ->and((new TmdbSource)->lookup(MediaType::Movie, '693134'))->toBeNull();

    Http::assertNothingSent();
});

it('only supports movies', function () {
    $source = new TmdbSource;

    expect($source->source())->toBe(MediaSource::Tmdb)
        ->and($source->supports(MediaType::Movie))->toBeTrue()
        ->and($source->supports(MediaType::Book))->toBeFalse()
        ->and($source->search(MediaType::Book, 'dune'))->toBe([])
        ->and($source->lookup(MediaType::Book, '693134'))->toBeNull();
});

it('looks up a movie with credits and maps the director and runtime', function () {
    Http::fake([
        'api.themoviedb.org/3/movie/693134*' => Http::response([
            'id' => 693134,
            'title' => 'Dune: Parte Dos',
            'original_title' => 'Dune: Part Two',
            'release_date' => '2024-02-27',
            'overview' => 'Paul Atreides...',
            'poster_path' => '/poster.jpg',
            'runtime' => 167,
            'genres' => [
                ['id' => 878, 'name' => 'Ciencia ficción'],
                ['id' => 12, 'name' => 'Aventura'],
            ],
            'credits' => ['crew' => [
                ['job' => 'Producer', 'name' => 'Mary Parent'],
                ['job' => 'Director', 'name' => 'Denis Villeneuve'],
                ['job' => 'Director', 'name' => 'Otra Persona'],
            ]],
        ], 200),
    ]);

    $candidate = (new TmdbSource)->lookup(MediaType::Movie, '693134');

    expect($candidate)->not->toBeNull()
        ->and($candidate->externalId)->toBe('693134')
        ->and($candidate->title)->toBe('Dune: Parte Dos')
        ->and($candidate->creator)->toBe('Denis Villeneuve')
        ->and($candidate->year)->toBe(2024)
        ->and($candidate->genres)->toBe(['Ciencia ficción', 'Aventura'])
        ->and($candidate->metadata)->toBe(['runtime' => 167])
        ->and($candidate->progressUnit)->toBe(ProgressUnit::Views)
        ->and($candidate->totalUnits)->toBe(1);

    Http::assertSent(function (Request $request): bool {
        $params = tmdbQueryParams($request);

        return str_starts_with($request->url(), 'https://api.themoviedb.org/3/movie/693134?')
            && ($params['api_key'] ?? null) === 'tmdb-test-key'
            && ($params['language'] ?? null) === 'es-AR'
            && ($params['append_to_response'] ?? null) === 'credits';
    });
});

it('returns null for a malformed lookup payload', function () {
    Http::fake(['api.themoviedb.org/3/movie/*' => Http::response(['id' => 693134], 200)]);

    expect((new TmdbSource)->lookup(MediaType::Movie, '693134'))->toBeNull();
});

it('returns null when lookup receives a non-json body', function () {
    Http::fake(['api.themoviedb.org/3/movie/*' => Http::response('nope', 200)]);

    expect((new TmdbSource)->lookup(MediaType::Movie, '693134'))->toBeNull();
});

it('returns an empty list for a malformed search payload', function () {
    Http::fake(['api.themoviedb.org/*' => Http::response(['results' => 'nope'], 200)]);

    expect((new TmdbSource)->search(MediaType::Movie, 'dune'))->toBe([]);
});

it('skips results without an id or title and tolerates unusable release dates', function () {
    Http::fake(['api.themoviedb.org/*' => Http::response(['results' => [
        ['title' => 'Sin id'],
        ['id' => 1],
        ['id' => 2, 'title' => 'Sin fecha usable', 'release_date' => '202'],
        ['id' => 3, 'title' => 'Sin póster', 'poster_path' => null, 'release_date' => ''],
    ]], 200)]);

    $candidates = (new TmdbSource)->search(MediaType::Movie, 'x');

    expect($candidates)->toHaveCount(2)
        ->and($candidates[0]->externalId)->toBe('2')
        ->and($candidates[0]->year)->toBeNull()
        ->and($candidates[0]->coverUrl)->toBeNull()
        ->and($candidates[1]->externalId)->toBe('3')
        ->and($candidates[1]->year)->toBeNull();
});
