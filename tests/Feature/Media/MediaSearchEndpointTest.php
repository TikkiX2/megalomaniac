<?php

use App\Media\MediaSourceManager;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Tests\Support\FakeMediaProvider;

beforeEach(function (): void {
    Queue::fake();
    Http::preventStrayRequests();
});

uses(RefreshDatabase::class);

/**
 * Bind a manager built from fakes, bypassing the container tag.
 */
function bindMediaSearchManager(MediaSourceManager $manager): void
{
    app()->instance(MediaSourceManager::class, $manager);
}

it('returns candidates for a movie search', function () {
    bindMediaSearchManager(new MediaSourceManager([new FakeMediaProvider]));

    $response = $this->actingAs(User::factory()->create())
        ->getJson('/multimedia/buscar?type=movie&q=dune');

    $response->assertOk()
        ->assertJsonCount(2, 'candidates')
        ->assertJsonPath('candidates.0.title', 'Dune')
        ->assertJsonPath('candidates.1.external_id', '693134')
        ->assertJsonPath('failed_sources', []);

    expect($response->json('candidates.0'))->toHaveKeys([
        'external_id',
        'title',
        'cover_url',
        'progress_unit',
        'total_units',
    ]);
});

it('returns an empty candidate list for a type with no applicable provider', function () {
    bindMediaSearchManager(new MediaSourceManager([new FakeMediaProvider]));

    $this->actingAs(User::factory()->create())
        ->getJson('/multimedia/buscar?type=book&q=dune')
        ->assertOk()
        ->assertJsonPath('candidates', [])
        ->assertJsonPath('failed_sources', []);
});

it('reports the failing source instead of failing the request', function () {
    bindMediaSearchManager(new MediaSourceManager([new FakeMediaProvider(throws: true)]));

    $this->actingAs(User::factory()->create())
        ->getJson('/multimedia/buscar?type=movie&q=dune')
        ->assertOk()
        ->assertJsonPath('candidates', [])
        ->assertJsonPath('failed_sources', ['TMDB']);
});

it('rejects a search without a query', function () {
    bindMediaSearchManager(new MediaSourceManager([new FakeMediaProvider]));

    $this->actingAs(User::factory()->create())
        ->getJson('/multimedia/buscar?type=movie')
        ->assertStatus(422)
        ->assertJsonValidationErrors('q');
});

it('rejects a query shorter than two characters', function () {
    bindMediaSearchManager(new MediaSourceManager([new FakeMediaProvider]));

    $this->actingAs(User::factory()->create())
        ->getJson('/multimedia/buscar?type=movie&q=d')
        ->assertStatus(422)
        ->assertJsonValidationErrors('q');
});

it('rejects an unknown media type', function () {
    bindMediaSearchManager(new MediaSourceManager([new FakeMediaProvider]));

    $this->actingAs(User::factory()->create())
        ->getJson('/multimedia/buscar?type=podcast&q=dune')
        ->assertStatus(422)
        ->assertJsonValidationErrors('type');
});

it('redirects guests to the login page', function () {
    bindMediaSearchManager(new MediaSourceManager([new FakeMediaProvider]));

    $this->get('/multimedia/buscar?type=movie&q=dune')
        ->assertRedirect('/login');
});
