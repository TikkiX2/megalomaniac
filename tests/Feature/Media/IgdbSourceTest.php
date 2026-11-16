<?php

declare(strict_types=1);

use App\Media\Enums\MediaSource;
use App\Media\Enums\MediaType;
use App\Media\Enums\ProgressUnit;
use App\Media\Sources\IgdbSource;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

const IGDB_TOKEN_URL = 'https://id.twitch.tv/oauth2/token';

const IGDB_GAMES_URL = 'https://api.igdb.com/v4/games';

beforeEach(function () {
    Cache::flush();
    config([
        'media.http.user_agent' => 'MegalomaniacMedia/1.0 (+uso personal)',
        'media.igdb.client_id' => 'client-id',
        'media.igdb.client_secret' => 'client-secret',
    ]);
});

/**
 * Fake the OAuth token endpoint plus the games endpoint.
 *
 * @param  array<int, mixed>  $rows
 */
function igdbFake(array $rows): void
{
    Http::fake([
        IGDB_TOKEN_URL => Http::response([
            'access_token' => 'igdb-token',
            'expires_in' => 5184000,
            'token_type' => 'bearer',
        ], 200),
        IGDB_GAMES_URL => Http::response($rows, 200),
    ]);
}

/**
 * Raw APICalypse body of a recorded games request.
 */
function igdbBody(Request $request): string
{
    return $request->body();
}

/**
 * Search rows shared by the mapping tests.
 *
 * @return array<int, array<string, mixed>>
 */
function igdbGameRows(): array
{
    return [[
        'id' => 1029,
        'name' => 'Dune',
        'slug' => 'dune',
        'first_release_date' => 694224000,
        'cover' => ['url' => '//images.igdb.com/igdb/image/upload/t_thumb/co1abc.jpg'],
        'summary' => 'A strategy adventure on Arrakis.',
        'genres' => [['name' => 'Strategy'], ['name' => 'Adventure'], ['name' => 'Strategy']],
        'platforms' => [['name' => 'PC (Microsoft Windows)'], ['name' => 'Amiga']],
        'involved_companies' => [
            ['developer' => false, 'publisher' => true, 'company' => ['name' => 'Virgin Interactive']],
            ['developer' => true, 'publisher' => false, 'company' => ['name' => 'Cryo Interactive']],
        ],
    ]];
}

it('maps igdb game rows to candidates', function () {
    igdbFake(igdbGameRows());

    $candidates = (new IgdbSource)->search(MediaType::Game, 'dune');

    expect($candidates)->toHaveCount(1)
        ->and($candidates[0]->type)->toBe(MediaType::Game)
        ->and($candidates[0]->source)->toBe(MediaSource::Igdb)
        ->and($candidates[0]->externalId)->toBe('1029')
        ->and($candidates[0]->title)->toBe('Dune')
        ->and($candidates[0]->year)->toBe(1992)
        ->and($candidates[0]->creator)->toBe('Cryo Interactive')
        ->and($candidates[0]->synopsis)->toBe('A strategy adventure on Arrakis.')
        ->and($candidates[0]->coverUrl)->toBe('https://images.igdb.com/igdb/image/upload/t_cover_big/co1abc.jpg')
        ->and($candidates[0]->genres)->toBe(['Strategy', 'Adventure'])
        ->and($candidates[0]->progressUnit)->toBe(ProgressUnit::Hours)
        ->and($candidates[0]->totalUnits)->toBeNull()
        ->and($candidates[0]->metadata['platforms'])->toBe(['PC (Microsoft Windows)', 'Amiga'])
        ->and($candidates[0]->metadata['slug'])->toBe('dune');
});

it('caches the oauth token and sends an apicalypse search body', function () {
    igdbFake(igdbGameRows());

    (new IgdbSource)->search(MediaType::Game, ' dune ');

    expect(Cache::get('media:igdb:token'))->toBe('igdb-token');

    Http::assertSent(function (Request $request): bool {
        return $request->method() === 'POST'
            && $request->url() === IGDB_TOKEN_URL
            && $request['client_id'] === 'client-id'
            && $request['client_secret'] === 'client-secret'
            && $request['grant_type'] === 'client_credentials';
    });

    Http::assertSent(function (Request $request): bool {
        $body = igdbBody($request);

        return $request->method() === 'POST'
            && $request->url() === IGDB_GAMES_URL
            && $request->hasHeader('Client-ID', 'client-id')
            && $request->hasHeader('Authorization', 'Bearer igdb-token')
            && $request->hasHeader('User-Agent', 'MegalomaniacMedia/1.0 (+uso personal)')
            && str_contains($body, 'search "dune";')
            && str_contains($body, 'fields name,first_release_date,cover.url,summary,genres.name,platforms.name,involved_companies.company.name,involved_companies.developer,slug;')
            && str_contains($body, 'limit 10;');
    });
});

it('fetches the token once for two searches', function () {
    igdbFake(igdbGameRows());

    $source = new IgdbSource;
    $source->search(MediaType::Game, 'dune');
    $source->search(MediaType::Game, 'dune ii');

    $tokenRequests = Http::recorded(
        fn (Request $request): bool => $request->url() === IGDB_TOKEN_URL,
    );

    expect($tokenRequests)->toHaveCount(1);

    Http::assertSentCount(3);
});

it('escapes and quotes the search term against apicalypse injection', function () {
    igdbFake([]);

    (new IgdbSource)->search(MediaType::Game, 'dune "messiah" \\ end');

    Http::assertSent(function (Request $request): bool {
        return $request->url() === IGDB_GAMES_URL
            && str_contains(igdbBody($request), 'search "dune \"messiah\" \\\\ end";');
    });
});

it('looks up a game by id with a where clause', function () {
    igdbFake([[
        'id' => 603,
        'name' => 'Deus Ex',
        'slug' => 'deus-ex',
        'first_release_date' => 962409600,
        'cover' => ['url' => '//images.igdb.com/igdb/image/upload/t_cover_small/co2xyz.png'],
        'summary' => 'A cyberpunk conspiracy.',
        'genres' => [['name' => 'Role-playing (RPG)']],
        'platforms' => [['name' => 'PC (Microsoft Windows)']],
        'involved_companies' => [
            ['developer' => true, 'publisher' => false, 'company' => ['name' => 'Ion Storm']],
        ],
    ]]);

    $game = (new IgdbSource)->lookup(MediaType::Game, '603');

    expect($game)->not->toBeNull()
        ->and($game->externalId)->toBe('603')
        ->and($game->title)->toBe('Deus Ex')
        ->and($game->year)->toBe(2000)
        ->and($game->creator)->toBe('Ion Storm')
        ->and($game->coverUrl)->toBe('https://images.igdb.com/igdb/image/upload/t_cover_big/co2xyz.png')
        ->and($game->genres)->toBe(['Role-playing (RPG)'])
        ->and($game->metadata['platforms'])->toBe(['PC (Microsoft Windows)']);

    Http::assertSent(function (Request $request): bool {
        $body = igdbBody($request);

        return $request->url() === IGDB_GAMES_URL
            && str_contains($body, 'where id = 603;')
            && ! str_contains($body, 'search ');
    });
});

it('only supports games', function () {
    Http::preventStrayRequests();
    $source = new IgdbSource;

    expect($source->source())->toBe(MediaSource::Igdb)
        ->and($source->supports(MediaType::Game))->toBeTrue()
        ->and($source->supports(MediaType::Movie))->toBeFalse()
        ->and($source->supports(MediaType::Album))->toBeFalse()
        ->and($source->supports(MediaType::Book))->toBeFalse()
        ->and($source->supports(MediaType::Manga))->toBeFalse()
        ->and($source->supports(MediaType::Anime))->toBeFalse()
        ->and($source->search(MediaType::Movie, 'dune'))->toBe([])
        ->and($source->search(MediaType::Game, '   '))->toBe([])
        ->and($source->lookup(MediaType::Movie, '603'))->toBeNull()
        ->and($source->lookup(MediaType::Game, '  '))->toBeNull()
        ->and($source->lookup(MediaType::Game, 'no-es-un-id'))->toBeNull();

    Http::assertNothingSent();
});

it('returns an empty list and null without credentials', function () {
    config([
        'media.igdb.client_id' => null,
        'media.igdb.client_secret' => null,
    ]);
    Http::preventStrayRequests();

    $source = new IgdbSource;

    expect($source->search(MediaType::Game, 'dune'))->toBe([])
        ->and($source->lookup(MediaType::Game, '603'))->toBeNull()
        ->and(Cache::get('media:igdb:token'))->toBeNull();

    Http::assertNothingSent();
});

it('normalizes cover urls that arrive without a size segment', function () {
    igdbFake([[
        'id' => 9,
        'name' => 'Sin tamaño',
        'cover' => ['url' => 'https://images.igdb.com/igdb/image/upload/co9.jpg'],
    ]]);

    $candidates = (new IgdbSource)->search(MediaType::Game, 'x');

    expect($candidates)->toHaveCount(1)
        ->and($candidates[0]->coverUrl)->toBe('https://images.igdb.com/igdb/image/upload/t_cover_big/co9.jpg');
});

it('refreshes a stale cached token once and retries the search', function () {
    Cache::put('media:igdb:token', 'stale-token', now()->addDay());

    Http::fake([
        IGDB_TOKEN_URL => Http::response(['access_token' => 'fresh-token'], 200),
        IGDB_GAMES_URL => Http::sequence()
            ->push(['message' => 'Unauthorized'], 401)
            ->push(igdbGameRows(), 200),
    ]);

    $candidates = (new IgdbSource)->search(MediaType::Game, 'dune');

    expect($candidates)->toHaveCount(1)
        ->and($candidates[0]->title)->toBe('Dune')
        ->and(Cache::get('media:igdb:token'))->toBe('fresh-token');

    $games = Http::recorded(fn (Request $request): bool => $request->url() === IGDB_GAMES_URL)->values();

    expect($games)->toHaveCount(2)
        ->and($games[0][0]->hasHeader('Authorization', 'Bearer stale-token'))->toBeTrue()
        ->and($games[1][0]->hasHeader('Authorization', 'Bearer fresh-token'))->toBeTrue()
        ->and(Http::recorded(fn (Request $request): bool => $request->url() === IGDB_TOKEN_URL))->toHaveCount(1);
});

it('exchanges the token twice when a cached token goes stale between searches', function () {
    Http::fake([
        IGDB_TOKEN_URL => Http::sequence()
            ->push(['access_token' => 'token-one'], 200)
            ->push(['access_token' => 'token-two'], 200),
        IGDB_GAMES_URL => Http::sequence()
            ->push(igdbGameRows(), 200)
            ->push(['message' => 'Unauthorized'], 401)
            ->push(igdbGameRows(), 200),
    ]);

    $source = new IgdbSource;

    expect($source->search(MediaType::Game, 'dune'))->toHaveCount(1)
        ->and(Cache::get('media:igdb:token'))->toBe('token-one');

    $secondSearch = $source->search(MediaType::Game, 'dune again');

    expect($secondSearch)->toHaveCount(1)
        ->and($secondSearch[0]->title)->toBe('Dune')
        ->and(Cache::get('media:igdb:token'))->toBe('token-two')
        ->and(Http::recorded(fn (Request $request): bool => $request->url() === IGDB_TOKEN_URL))->toHaveCount(2);
});

it('refreshes the token for an auth error object delivered with a 2xx status', function () {
    Cache::put('media:igdb:token', 'stale-token', now()->addDay());

    Http::fake([
        IGDB_TOKEN_URL => Http::response(['access_token' => 'fresh-token'], 200),
        IGDB_GAMES_URL => Http::sequence()
            ->push(['message' => 'Invalid authorization token'], 200)
            ->push(igdbGameRows(), 200),
    ]);

    expect((new IgdbSource)->search(MediaType::Game, 'dune'))->toHaveCount(1)
        ->and(Http::recorded(fn (Request $request): bool => $request->url() === IGDB_TOKEN_URL))->toHaveCount(1);
});

it('retries at most once when the refreshed token is also rejected', function () {
    Cache::put('media:igdb:token', 'stale-token', now()->addDay());

    Http::fake([
        IGDB_TOKEN_URL => Http::response(['access_token' => 'fresh-token'], 200),
        IGDB_GAMES_URL => Http::response(['message' => 'Unauthorized'], 401),
    ]);

    expect((new IgdbSource)->search(MediaType::Game, 'dune'))->toBe([])
        ->and(Http::recorded(fn (Request $request): bool => $request->url() === IGDB_GAMES_URL))->toHaveCount(2)
        ->and(Http::recorded(fn (Request $request): bool => $request->url() === IGDB_TOKEN_URL))->toHaveCount(1);
});

it('does not retry a valid empty list or a non-auth failure', function (mixed $body, int $status) {
    Cache::put('media:igdb:token', 'cached-token', now()->addDay());

    Http::fake([
        IGDB_TOKEN_URL => Http::response(['access_token' => 'fresh-token'], 200),
        IGDB_GAMES_URL => Http::response($body, $status),
    ]);

    expect((new IgdbSource)->search(MediaType::Game, 'dune'))->toBe([])
        ->and(Http::recorded(fn (Request $request): bool => $request->url() === IGDB_GAMES_URL))->toHaveCount(1)
        ->and(Http::recorded(fn (Request $request): bool => $request->url() === IGDB_TOKEN_URL))->toHaveCount(0)
        ->and(Cache::get('media:igdb:token'))->toBe('cached-token');
})->with([
    'valid empty list' => [[], 200],
    'assoc payload without a message' => [['games' => []], 200],
    'non-json body' => ['nope', 200],
    'server error object' => [['message' => 'boom'], 500],
    'rate limited' => [['message' => 'Too Many Requests'], 429],
]);

it('returns an empty list and caches nothing when the token exchange fails', function () {
    Http::fake([
        IGDB_TOKEN_URL => Http::response(['message' => 'invalid client'], 401),
        IGDB_GAMES_URL => Http::response(igdbGameRows(), 200),
    ]);

    expect((new IgdbSource)->search(MediaType::Game, 'dune'))->toBe([])
        ->and(Cache::get('media:igdb:token'))->toBeNull();

    Http::assertNotSent(fn (Request $request): bool => $request->url() === IGDB_GAMES_URL);
});

it('returns an empty list for malformed search payloads', function (mixed $body, int $status) {
    Http::fake([
        IGDB_TOKEN_URL => Http::response(['access_token' => 'igdb-token'], 200),
        IGDB_GAMES_URL => Http::response($body, $status),
    ]);

    expect((new IgdbSource)->search(MediaType::Game, 'dune'))->toBe([]);
})->with([
    'error object' => [['message' => 'Unauthorized'], 401],
    'non-json body' => ['nope', 200],
    'rows are not a list' => [['games' => []], 200],
    'rows without id' => [[['name' => 'Sin id']], 200],
    'rows without name' => [[['id' => 7]], 200],
]);

it('skips unusable rows and tolerates odd fields', function () {
    igdbFake([
        ['name' => 'Sin id'],
        ['id' => 0, 'name' => 'Id cero'],
        ['id' => 'abc', 'name' => 'Id no numérico'],
        ['id' => 5],
        'nope',
        [
            'id' => 8,
            'name' => 'Campos raros',
            'first_release_date' => 'nope',
            'cover' => 'nope',
            'summary' => '   ',
            'genres' => 'nope',
            'platforms' => ['nope'],
            'involved_companies' => [
                ['developer' => true, 'company' => 'nope'],
                ['developer' => true],
                ['company' => ['name' => 'Sin flag']],
            ],
        ],
    ]);

    $candidates = (new IgdbSource)->search(MediaType::Game, 'x');

    expect($candidates)->toHaveCount(1)
        ->and($candidates[0]->externalId)->toBe('8')
        ->and($candidates[0]->title)->toBe('Campos raros')
        ->and($candidates[0]->year)->toBeNull()
        ->and($candidates[0]->creator)->toBeNull()
        ->and($candidates[0]->synopsis)->toBeNull()
        ->and($candidates[0]->coverUrl)->toBeNull()
        ->and($candidates[0]->genres)->toBe([])
        ->and($candidates[0]->metadata)->toBe([]);
});

it('returns null for malformed lookup payloads', function (mixed $body) {
    Http::fake([
        IGDB_TOKEN_URL => Http::response(['access_token' => 'igdb-token'], 200),
        IGDB_GAMES_URL => Http::response($body, 200),
    ]);

    expect((new IgdbSource)->lookup(MediaType::Game, '603'))->toBeNull();
})->with([
    'error object' => [['message' => 'Unauthorized']],
    'empty list' => [[]],
    'row without id' => [[['name' => 'Sin id']]],
    'row without name' => [[['id' => 603]]],
    'non-json body' => ['nope'],
]);

it('lets transport failures bubble to the manager', function () {
    Http::fake(fn () => throw new ConnectionException('igdb is down'));

    expect(fn () => (new IgdbSource)->search(MediaType::Game, 'dune'))
        ->toThrow(ConnectionException::class);

    expect(fn () => (new IgdbSource)->lookup(MediaType::Game, '603'))
        ->toThrow(ConnectionException::class);
});
