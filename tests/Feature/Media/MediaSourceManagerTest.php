<?php

use App\Media\Contracts\MediaProvider;
use App\Media\Enums\MediaSource;
use App\Media\Enums\MediaType;
use App\Media\Enums\ProgressUnit;
use App\Media\MediaSourceManager;
use Illuminate\Support\Facades\Cache;
use Tests\Support\FakeMediaProvider;

beforeEach(function () {
    Cache::flush();
});

it('returns normalized candidates and caches the search', function () {
    $provider = new FakeMediaProvider;
    $manager = new MediaSourceManager([$provider]);

    $first = $manager->search(MediaType::Movie, 'dune');
    $second = $manager->search(MediaType::Movie, 'dune');

    expect($first->candidates)->toHaveCount(2)
        ->and($first->candidates[0]->title)->toBe('Dune')
        ->and($second->candidates)->toHaveCount(2)
        ->and($provider->calls)->toBe(1);
});

it('rehydrates cached candidates and serializes them with snake_case keys', function () {
    $provider = new FakeMediaProvider;
    $manager = new MediaSourceManager([$provider]);

    $manager->search(MediaType::Movie, 'dune');
    $cached = $manager->search(MediaType::Movie, 'dune');

    expect($cached->candidates[1]->externalId)->toBe('693134')
        ->and($cached->candidates[1]->year)->toBe(2024)
        ->and($cached->candidates[1]->progressUnit)->toBe(ProgressUnit::Views)
        ->and($cached->candidates[1]->metadata)->toBe(['runtime' => 155])
        ->and($cached->toArray()['candidates'][1])->toHaveKeys([
            'external_id', 'original_title', 'cover_url', 'total_units', 'progress_unit',
        ])
        ->and($cached->toArray()['failed_sources'])->toBe([])
        ->and($provider->calls)->toBe(1);
});

it('discards a corrupt cache row and refetches from the provider', function () {
    $provider = new FakeMediaProvider;
    $manager = new MediaSourceManager([$provider]);

    Cache::put('media:search:tmdb:movie:'.sha1('dune'), [['type' => 'movie']], 60);

    $result = $manager->search(MediaType::Movie, 'dune');

    expect($result->candidates)->toHaveCount(2)
        ->and($provider->calls)->toBe(1);
});

it('treats a legacy empty cache entry as a miss', function () {
    $provider = new FakeMediaProvider;
    $manager = new MediaSourceManager([$provider]);

    Cache::put('media:search:tmdb:movie:'.sha1('dune'), [], 60);

    expect($manager->search(MediaType::Movie, 'dune')->candidates)->toHaveCount(2)
        ->and($provider->calls)->toBe(1);
});

it('does not cache an empty provider result', function () {
    $provider = new FakeMediaProvider(empty: true);
    $manager = new MediaSourceManager([$provider]);

    $manager->search(MediaType::Movie, 'nothing');

    expect(Cache::get('media:search:tmdb:movie:'.sha1('nothing')))->toBeNull();

    expect($manager->search(MediaType::Movie, 'nothing')->candidates)->toBe([])
        ->and($provider->calls)->toBe(2);
});

it('resolves the manager from the container before the adapters land', function () {
    $manager = app(MediaSourceManager::class);
    $tagged = iterator_to_array(app()->tagged('media.providers'));

    expect($manager)->toBeInstanceOf(MediaSourceManager::class)
        ->and(app(MediaSourceManager::class))->toBe($manager)
        ->and($tagged)->each->toBeInstanceOf(MediaProvider::class);
});

it('isolates provider failures into failed_sources', function () {
    $manager = new MediaSourceManager([new FakeMediaProvider(throws: true)]);

    $result = $manager->search(MediaType::Movie, 'dune');

    expect($result->candidates)->toBe([])
        ->and($result->failedSources)->toBe(['TMDB']);
});

it('returns an empty result for manual or unsupported searches', function () {
    $manager = new MediaSourceManager([new FakeMediaProvider]);

    expect($manager->search(MediaType::Book, 'x')->candidates)->toBe([])
        ->and($manager->search(MediaType::Movie, 'x', MediaSource::Manual)->candidates)->toBe([]);
});

it('delegates lookup and returns null when the provider fails', function () {
    $provider = new FakeMediaProvider;
    $manager = new MediaSourceManager([$provider]);

    expect($manager->lookup(MediaType::Movie, MediaSource::Tmdb, '603')?->title)->toBe('Dune')
        ->and($manager->lookup(MediaType::Movie, MediaSource::Igdb, '603'))->toBeNull();
});

it('returns null instead of throwing when lookup fails', function () {
    $manager = new MediaSourceManager([new FakeMediaProvider(throws: true)]);

    expect($manager->lookup(MediaType::Movie, MediaSource::Tmdb, '603'))->toBeNull();
});
