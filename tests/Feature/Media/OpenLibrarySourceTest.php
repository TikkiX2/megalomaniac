<?php

declare(strict_types=1);

use App\Media\Enums\MediaSource;
use App\Media\Enums\MediaType;
use App\Media\Enums\ProgressUnit;
use App\Media\Sources\OpenLibrarySource;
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
function openLibraryQueryParams(Request $request): array
{
    parse_str((string) parse_url($request->url(), PHP_URL_QUERY), $params);

    return $params;
}

it('maps open library search docs to book candidates', function () {
    Http::fake([
        'openlibrary.org/search.json*' => Http::response(['docs' => [
            [
                'key' => '/works/OL123W',
                'title' => 'Dune',
                'author_name' => ['Frank Herbert', 'Brian Herbert'],
                'first_publish_year' => 1965,
                'cover_i' => 240726,
                'number_of_pages_median' => 412,
                'subject' => ['Science fiction', 'Dune (Imaginary place)', 'Science fiction'],
            ],
            [
                'key' => '/works/OL456W',
                'title' => 'Sin portada',
                'author_name' => ['Anónimo'],
                'first_publish_year' => '2001',
                'number_of_pages_median' => 'nope',
                'subject' => 'nope',
            ],
        ]], 200),
    ]);

    $candidates = (new OpenLibrarySource)->search(MediaType::Book, 'dune');

    expect($candidates)->toHaveCount(2)
        ->and($candidates[0]->type)->toBe(MediaType::Book)
        ->and($candidates[0]->source)->toBe(MediaSource::OpenLibrary)
        ->and($candidates[0]->externalId)->toBe('OL123W')
        ->and($candidates[0]->title)->toBe('Dune')
        ->and($candidates[0]->year)->toBe(1965)
        ->and($candidates[0]->creator)->toBe('Frank Herbert')
        ->and($candidates[0]->coverUrl)->toBe('https://covers.openlibrary.org/b/id/240726-L.jpg')
        ->and($candidates[0]->genres)->toBe(['Science fiction', 'Dune (Imaginary place)'])
        ->and($candidates[0]->progressUnit)->toBe(ProgressUnit::Pages)
        ->and($candidates[0]->totalUnits)->toBe(412)
        ->and($candidates[0]->metadata)->toBe([])
        ->and($candidates[1]->externalId)->toBe('OL456W')
        ->and($candidates[1]->year)->toBe(2001)
        ->and($candidates[1]->creator)->toBe('Anónimo')
        ->and($candidates[1]->coverUrl)->toBeNull()
        ->and($candidates[1]->genres)->toBe([])
        ->and($candidates[1]->totalUnits)->toBeNull();
});

it('queries the search endpoint with the required fields and limit', function () {
    Http::fake(['openlibrary.org/search.json*' => Http::response(['docs' => []], 200)]);

    (new OpenLibrarySource)->search(MediaType::Book, '  dune messiah  ');

    Http::assertSent(function (Request $request): bool {
        $params = openLibraryQueryParams($request);

        return $request->method() === 'GET'
            && str_starts_with($request->url(), 'https://openlibrary.org/search.json?')
            && ($params['q'] ?? null) === 'dune messiah'
            && ($params['limit'] ?? null) === '10'
            && ($params['fields'] ?? null) === 'key,title,author_name,first_publish_year,cover_i,number_of_pages_median,subject'
            && $request->hasHeader('User-Agent', 'MegalomaniacMedia/1.0 (+uso personal)');
    });
});

it('returns no candidates for a blank query without hitting the network', function () {
    Http::preventStrayRequests();

    expect((new OpenLibrarySource)->search(MediaType::Book, '   '))->toBe([]);

    Http::assertNothingSent();
});

it('only supports books', function () {
    Http::preventStrayRequests();
    $source = new OpenLibrarySource;

    expect($source->source())->toBe(MediaSource::OpenLibrary)
        ->and($source->supports(MediaType::Book))->toBeTrue()
        ->and($source->supports(MediaType::Movie))->toBeFalse()
        ->and($source->supports(MediaType::Album))->toBeFalse()
        ->and($source->search(MediaType::Movie, 'dune'))->toBe([])
        ->and($source->lookup(MediaType::Movie, 'OL123W'))->toBeNull()
        ->and($source->lookup(MediaType::Book, '  '))->toBeNull();

    Http::assertNothingSent();
});

it('looks up a work and derives the cover from the covers list', function () {
    Http::fake([
        'openlibrary.org/works/OL123W.json*' => Http::response([
            'key' => '/works/OL123W',
            'title' => 'Dune',
            'covers' => [240726, 240727],
            'first_publish_date' => '1965-08-01',
            'subjects' => ['Science fiction', 'Desert planets'],
        ], 200),
    ]);

    $candidate = (new OpenLibrarySource)->lookup(MediaType::Book, '/works/OL123W');

    expect($candidate)->not->toBeNull()
        ->and($candidate->type)->toBe(MediaType::Book)
        ->and($candidate->source)->toBe(MediaSource::OpenLibrary)
        ->and($candidate->externalId)->toBe('OL123W')
        ->and($candidate->title)->toBe('Dune')
        ->and($candidate->year)->toBe(1965)
        ->and($candidate->coverUrl)->toBe('https://covers.openlibrary.org/b/id/240726-L.jpg')
        ->and($candidate->genres)->toBe(['Science fiction', 'Desert planets'])
        ->and($candidate->progressUnit)->toBe(ProgressUnit::Pages)
        ->and($candidate->totalUnits)->toBeNull();

    Http::assertSent(function (Request $request): bool {
        return $request->method() === 'GET'
            && $request->url() === 'https://openlibrary.org/works/OL123W.json'
            && $request->hasHeader('User-Agent', 'MegalomaniacMedia/1.0 (+uso personal)');
    });
});

it('returns null for a malformed lookup payload', function () {
    Http::fake(['openlibrary.org/works/*' => Http::response(['key' => '/works/OL123W'], 200)]);

    expect((new OpenLibrarySource)->lookup(MediaType::Book, 'OL123W'))->toBeNull();
});

it('returns null when lookup receives a non-json body', function () {
    Http::fake(['openlibrary.org/works/*' => Http::response('nope', 200)]);

    expect((new OpenLibrarySource)->lookup(MediaType::Book, 'OL123W'))->toBeNull();
});

it('returns an empty list for a malformed search payload', function () {
    Http::fake(['openlibrary.org/search.json*' => Http::response(['docs' => 'nope'], 200)]);
    expect((new OpenLibrarySource)->search(MediaType::Book, 'dune'))->toBe([]);

    Http::fake(['openlibrary.org/search.json*' => Http::response('nope', 200)]);
    expect((new OpenLibrarySource)->search(MediaType::Book, 'dune'))->toBe([]);
});

it('skips docs without a usable key or title and tolerates odd fields', function () {
    Http::fake(['openlibrary.org/search.json*' => Http::response(['docs' => [
        ['title' => 'Sin clave'],
        ['key' => '/works/OL1W'],
        ['key' => '/works/OL2W', 'title' => 'Clave rara', 'key_extra' => true],
        ['key' => 'basura', 'title' => 'Clave sin prefijo'],
        ['key' => '/works/', 'title' => 'Clave vacía'],
        ['key' => '/works/OL3W', 'title' => 'Campos raros', 'first_publish_year' => '196', 'cover_i' => 'nope', 'author_name' => 'nope', 'number_of_pages_median' => 0],
        ['key' => '/works/OL4W', 'title' => 'Portada y páginas como texto', 'cover_i' => '999', 'number_of_pages_median' => '288'],
        'nope',
    ]], 200)]);

    $candidates = (new OpenLibrarySource)->search(MediaType::Book, 'x');

    expect($candidates)->toHaveCount(3)
        ->and($candidates[0]->externalId)->toBe('OL2W')
        ->and($candidates[0]->title)->toBe('Clave rara')
        ->and($candidates[1]->externalId)->toBe('OL3W')
        ->and($candidates[1]->year)->toBeNull()
        ->and($candidates[1]->coverUrl)->toBeNull()
        ->and($candidates[1]->creator)->toBeNull()
        ->and($candidates[1]->totalUnits)->toBeNull()
        ->and($candidates[2]->externalId)->toBe('OL4W')
        ->and($candidates[2]->coverUrl)->toBe('https://covers.openlibrary.org/b/id/999-L.jpg')
        ->and($candidates[2]->totalUnits)->toBe(288);
});

it('caps genres at twenty unique subjects and truncates each to sixty characters', function () {
    $longPrefix = str_repeat('ñ', 60);
    $subjects = [
        str_repeat('ñ', 80),
        $longPrefix.' con cola',
        $longPrefix,
    ];

    foreach (range(1, 24) as $index) {
        $subjects[] = 'Tema '.$index.' '.str_repeat('x', 80);
    }

    Http::fake(['openlibrary.org/search.json*' => Http::response(['docs' => [
        ['key' => '/works/OL999W', 'title' => 'Muchos temas', 'subject' => $subjects],
    ]], 200)]);

    $genres = (new OpenLibrarySource)->search(MediaType::Book, 'temas')[0]->genres;

    expect($genres)->toHaveCount(20)
        ->and($genres[0])->toBe($longPrefix)
        ->and(mb_strlen($genres[0]))->toBe(60)
        ->and($genres[1])->toBe(mb_substr($subjects[3], 0, 60))
        ->and(array_values(array_unique($genres)))->toBe($genres)
        ->and(array_filter($genres, static fn (string $genre): bool => mb_strlen($genre) > 60))->toBe([]);
});

it('lets transport failures bubble to the manager', function () {
    Http::fake(fn () => throw new ConnectionException('open library is down'));

    expect(fn () => (new OpenLibrarySource)->search(MediaType::Book, 'dune'))
        ->toThrow(ConnectionException::class);

    expect(fn () => (new OpenLibrarySource)->lookup(MediaType::Book, 'OL123W'))
        ->toThrow(ConnectionException::class);
});
