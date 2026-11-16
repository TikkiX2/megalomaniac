<?php

declare(strict_types=1);

use App\Media\Enums\MediaSource;
use App\Media\Enums\MediaType;
use App\Media\Enums\ProgressUnit;
use App\Media\Sources\AniListSource;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;

beforeEach(function () {
    config(['media.http.user_agent' => 'MegalomaniacMedia/1.0 (+uso personal)']);
});

/**
 * Decoded JSON body of a recorded GraphQL request.
 *
 * @return array<string, mixed>
 */
function aniListRequestBody(Request $request): array
{
    return $request->data();
}

/**
 * Query string of a recorded GraphQL request.
 */
function aniListQuery(Request $request): string
{
    return (string) (aniListRequestBody($request)['query'] ?? '');
}

it('maps anilist anime results to candidates', function () {
    Http::fake([
        'graphql.anilist.co' => Http::response(['data' => ['Page' => ['media' => [[
            'id' => 16498,
            'title' => [
                'romaji' => 'Shingeki no Kyojin',
                'english' => 'Attack on Titan',
                'native' => '進撃の巨人',
            ],
            'startDate' => ['year' => 2013],
            'episodes' => 25,
            'chapters' => null,
            'coverImage' => ['large' => 'https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx16498.jpg'],
            'description' => '<b>Several hundred years ago</b>, humans &amp; titans &quot;lived&quot;.<br>Now they fight.',
            'genres' => ['Action', 'Drama', 'Action'],
            'studios' => ['nodes' => [['name' => 'Wit Studio'], ['name' => 'Production I.G']]],
        ]]]]], 200),
    ]);

    $candidates = (new AniListSource)->search(MediaType::Anime, 'shingeki');

    expect($candidates)->toHaveCount(1)
        ->and($candidates[0]->type)->toBe(MediaType::Anime)
        ->and($candidates[0]->source)->toBe(MediaSource::AniList)
        ->and($candidates[0]->externalId)->toBe('16498')
        ->and($candidates[0]->title)->toBe('Attack on Titan')
        ->and($candidates[0]->originalTitle)->toBe('Shingeki no Kyojin')
        ->and($candidates[0]->year)->toBe(2013)
        ->and($candidates[0]->creator)->toBe('Wit Studio')
        ->and($candidates[0]->synopsis)->toBe('Several hundred years ago, humans & titans "lived". Now they fight.')
        ->and($candidates[0]->coverUrl)->toBe('https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx16498.jpg')
        ->and($candidates[0]->genres)->toBe(['Action', 'Drama'])
        ->and($candidates[0]->progressUnit)->toBe(ProgressUnit::Episodes)
        ->and($candidates[0]->totalUnits)->toBe(25)
        ->and($candidates[0]->metadata)->toBe([]);
});

it('maps anilist manga results to candidates and falls back to romaji then native titles', function () {
    Http::fake([
        'graphql.anilist.co' => Http::response(['data' => ['Page' => ['media' => [
            [
                'id' => 30013,
                'title' => ['romaji' => 'Berserk', 'english' => null, 'native' => 'ベルセルク'],
                'startDate' => ['year' => 1989],
                'episodes' => null,
                'chapters' => 374,
                'coverImage' => ['large' => 'https://s4.anilist.co/file/anilistcdn/media/manga/cover/large/bx30013.jpg'],
                'description' => null,
                'genres' => ['Action', 'Horror'],
                'studios' => ['nodes' => []],
            ],
            [
                'id' => 25,
                'title' => ['romaji' => null, 'english' => null, 'native' => '鋼の錬金術師'],
                'startDate' => ['year' => 2001],
                'chapters' => 'nope',
            ],
        ]]]], 200),
    ]);

    $candidates = (new AniListSource)->search(MediaType::Manga, 'berserk');

    expect($candidates)->toHaveCount(2)
        ->and($candidates[0]->type)->toBe(MediaType::Manga)
        ->and($candidates[0]->source)->toBe(MediaSource::AniList)
        ->and($candidates[0]->externalId)->toBe('30013')
        ->and($candidates[0]->title)->toBe('Berserk')
        ->and($candidates[0]->originalTitle)->toBe('Berserk')
        ->and($candidates[0]->year)->toBe(1989)
        ->and($candidates[0]->creator)->toBeNull()
        ->and($candidates[0]->synopsis)->toBeNull()
        ->and($candidates[0]->genres)->toBe(['Action', 'Horror'])
        ->and($candidates[0]->progressUnit)->toBe(ProgressUnit::Chapters)
        ->and($candidates[0]->totalUnits)->toBe(374)
        ->and($candidates[1]->title)->toBe('鋼の錬金術師')
        ->and($candidates[1]->originalTitle)->toBeNull()
        ->and($candidates[1]->coverUrl)->toBeNull()
        ->and($candidates[1]->totalUnits)->toBeNull();

    Http::assertSent(function (Request $request): bool {
        $body = aniListRequestBody($request);

        return ($body['variables']['type'] ?? null) === 'MANGA'
            && ($body['variables']['search'] ?? null) === 'berserk';
    });
});

it('posts a page of ten graphql results with search and type variables', function () {
    Http::fake(['graphql.anilist.co' => Http::response(['data' => ['Page' => ['media' => []]]], 200)]);

    (new AniListSource)->search(MediaType::Anime, '  attack on titan  ');

    Http::assertSent(function (Request $request): bool {
        $body = aniListRequestBody($request);
        $query = aniListQuery($request);

        return $request->method() === 'POST'
            && $request->url() === 'https://graphql.anilist.co'
            && $request->isJson()
            && str_contains($query, 'Page(perPage: 10)')
            && str_contains($query, 'media(search: $search, type: $type)')
            && str_contains($query, 'description(asHtml: false)')
            && str_contains($query, 'studios(isMain: true)')
            && str_contains($query, 'coverImage { large }')
            && str_contains($query, 'episodes')
            && str_contains($query, 'chapters')
            && ($body['variables']['search'] ?? null) === 'attack on titan'
            && ($body['variables']['type'] ?? null) === 'ANIME'
            && $request->hasHeader('User-Agent', 'MegalomaniacMedia/1.0 (+uso personal)');
    });
});

it('looks up a work by id with the matching anilist type', function () {
    Http::fake([
        'graphql.anilist.co' => Http::sequence()
            ->push(['data' => ['Media' => [
                'id' => 16498,
                'title' => ['romaji' => 'Shingeki no Kyojin', 'english' => 'Attack on Titan'],
                'startDate' => ['year' => 2013],
                'episodes' => 25,
                'coverImage' => ['large' => 'https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx16498.jpg'],
                'genres' => ['Action'],
                'studios' => ['nodes' => [['name' => 'Wit Studio']]],
            ]]], 200)
            ->push(['data' => ['Media' => [
                'id' => 30013,
                'title' => ['romaji' => 'Berserk'],
                'chapters' => 374,
            ]]], 200),
    ]);

    $source = new AniListSource;

    $anime = $source->lookup(MediaType::Anime, '16498');
    $manga = $source->lookup(MediaType::Manga, '30013');

    expect($anime)->not->toBeNull()
        ->and($anime->externalId)->toBe('16498')
        ->and($anime->title)->toBe('Attack on Titan')
        ->and($anime->creator)->toBe('Wit Studio')
        ->and($anime->progressUnit)->toBe(ProgressUnit::Episodes)
        ->and($anime->totalUnits)->toBe(25)
        ->and($manga)->not->toBeNull()
        ->and($manga->title)->toBe('Berserk')
        ->and($manga->progressUnit)->toBe(ProgressUnit::Chapters)
        ->and($manga->totalUnits)->toBe(374);

    $bodies = [];

    Http::assertSent(function (Request $request) use (&$bodies): bool {
        $bodies[] = aniListRequestBody($request);

        return true;
    });

    expect($bodies)->toHaveCount(2)
        ->and($bodies[0]['query'] ?? '')->toContain('Media(id: $id, type: $type)')
        ->and($bodies[0]['variables'])->toBe(['id' => 16498, 'type' => 'ANIME'])
        ->and($bodies[1]['variables'])->toBe(['id' => 30013, 'type' => 'MANGA']);
});

it('only supports anime and manga', function () {
    Http::preventStrayRequests();
    $source = new AniListSource;

    expect($source->source())->toBe(MediaSource::AniList)
        ->and($source->supports(MediaType::Anime))->toBeTrue()
        ->and($source->supports(MediaType::Manga))->toBeTrue()
        ->and($source->supports(MediaType::Movie))->toBeFalse()
        ->and($source->supports(MediaType::Book))->toBeFalse()
        ->and($source->search(MediaType::Movie, 'dune'))->toBe([])
        ->and($source->search(MediaType::Anime, '   '))->toBe([])
        ->and($source->lookup(MediaType::Movie, '16498'))->toBeNull()
        ->and($source->lookup(MediaType::Anime, '  '))->toBeNull()
        ->and($source->lookup(MediaType::Anime, 'no-es-un-id'))->toBeNull();

    Http::assertNothingSent();
});

it('returns an empty list for malformed search payloads', function () {
    Http::fake(['graphql.anilist.co' => Http::response(['data' => 'nope'], 200)]);
    expect((new AniListSource)->search(MediaType::Anime, 'dune'))->toBe([]);

    Http::fake(['graphql.anilist.co' => Http::response(['data' => ['Page' => ['media' => 'nope']]], 200)]);
    expect((new AniListSource)->search(MediaType::Anime, 'dune'))->toBe([]);

    Http::fake(['graphql.anilist.co' => Http::response(['errors' => [['message' => 'Too Many Requests']]], 429)]);
    expect((new AniListSource)->search(MediaType::Anime, 'dune'))->toBe([]);

    Http::fake(['graphql.anilist.co' => Http::response('nope', 200)]);
    expect((new AniListSource)->search(MediaType::Anime, 'dune'))->toBe([]);
});

it('returns null for malformed lookup payloads', function () {
    Http::fake(['graphql.anilist.co' => Http::response(['data' => ['Media' => 'nope']], 200)]);
    expect((new AniListSource)->lookup(MediaType::Anime, '16498'))->toBeNull();

    Http::fake(['graphql.anilist.co' => Http::response(['data' => ['Media' => ['id' => 16498]]], 200)]);
    expect((new AniListSource)->lookup(MediaType::Anime, '16498'))->toBeNull();

    Http::fake(['graphql.anilist.co' => Http::response('nope', 200)]);
    expect((new AniListSource)->lookup(MediaType::Anime, '16498'))->toBeNull();
});

it('skips rows without a usable id or title and tolerates odd fields', function () {
    Http::fake(['graphql.anilist.co' => Http::response(['data' => ['Page' => ['media' => [
        ['title' => ['romaji' => 'Sin id']],
        ['id' => 'abc', 'title' => ['romaji' => 'Id no numérico']],
        ['id' => 0, 'title' => ['romaji' => 'Id cero']],
        ['id' => 5],
        ['id' => 6, 'title' => 'Título plano'],
        ['id' => 7, 'title' => ['romaji' => '  ']],
        [
            'id' => 8,
            'title' => ['romaji' => 'Campos raros'],
            'startDate' => ['year' => 19],
            'episodes' => 0,
            'chapters' => 'nope',
            'coverImage' => 'nope',
            'description' => '   ',
            'genres' => 'nope',
            'studios' => ['nodes' => 'nope'],
        ],
        'nope',
    ]]]], 200)]);

    $candidates = (new AniListSource)->search(MediaType::Anime, 'x');

    expect($candidates)->toHaveCount(1)
        ->and($candidates[0]->externalId)->toBe('8')
        ->and($candidates[0]->title)->toBe('Campos raros')
        ->and($candidates[0]->originalTitle)->toBe('Campos raros')
        ->and($candidates[0]->year)->toBeNull()
        ->and($candidates[0]->creator)->toBeNull()
        ->and($candidates[0]->synopsis)->toBeNull()
        ->and($candidates[0]->coverUrl)->toBeNull()
        ->and($candidates[0]->genres)->toBe([])
        ->and($candidates[0]->totalUnits)->toBeNull();
});

it('lets transport failures bubble to the manager', function () {
    Http::fake(fn () => throw new ConnectionException('anilist is down'));

    expect(fn () => (new AniListSource)->search(MediaType::Anime, 'dune'))
        ->toThrow(ConnectionException::class);

    expect(fn () => (new AniListSource)->lookup(MediaType::Anime, '16498'))
        ->toThrow(ConnectionException::class);
});
