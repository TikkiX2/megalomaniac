<?php

use App\Media\Enums\MediaSource;
use App\Media\Enums\MediaStatus;
use App\Media\Enums\MediaType;
use App\Media\Enums\ProgressUnit;
use App\Media\MediaSourceManager;
use App\Models\MediaEntry;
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
 * @param  array<string, mixed>  $overrides
 * @return array<string, mixed>
 */
function mediaStorePayload(array $overrides = []): array
{
    return array_merge([
        'type' => 'movie',
        'external_source' => 'manual',
        'external_id' => null,
        'title' => 'Dune',
        'original_title' => null,
        'year' => 2021,
        'creator' => null,
        'synopsis' => null,
        'cover_url' => null,
        'genres' => null,
        'metadata' => null,
        'status' => null,
        'rating' => null,
        'review' => null,
        'favorite' => null,
        'progress_current' => null,
        'progress_total' => null,
        'progress_unit' => null,
    ], $overrides);
}

/**
 * A minimal Yoopta document, matching the shape the editor persists.
 *
 * @return array<string, mixed>
 */
function mediaStoreReview(): array
{
    return [
        'block-1' => [
            'id' => 'block-1',
            'type' => 'Paragraph',
            'value' => [['children' => [['text' => 'Muy buena']]]],
        ],
    ];
}

function bindMediaStoreManager(MediaSourceManager $manager): void
{
    app()->instance(MediaSourceManager::class, $manager);
}

it('stores an imported candidate with its metadata and review text', function () {
    bindMediaStoreManager(new MediaSourceManager([new FakeMediaProvider]));

    $user = User::factory()->create();

    $response = $this->actingAs($user)->post('/multimedia', mediaStorePayload([
        'external_source' => 'tmdb',
        'external_id' => '603',
        'title' => 'Dune',
        'original_title' => 'Dune',
        'year' => 2021,
        'creator' => 'Denis Villeneuve',
        'synopsis' => 'Paul Atreides llega a Arrakis.',
        'cover_url' => 'https://image.tmdb.org/t/p/w500/dune.jpg',
        'genres' => ['Science Fiction', 'Adventure'],
        'metadata' => ['runtime' => 155],
        'status' => 'in_progress',
        'rating' => 8.5,
        'review' => mediaStoreReview(),
        'favorite' => true,
    ]));

    $response->assertRedirect(route('media.index'))
        ->assertSessionHas('success', 'Obra añadida.');

    $entry = MediaEntry::query()->sole();

    expect($entry->user_id)->toBe($user->id)
        ->and($entry->type)->toBe(MediaType::Movie)
        ->and($entry->external_source)->toBe(MediaSource::Tmdb)
        ->and($entry->external_id)->toBe('603')
        ->and($entry->status)->toBe(MediaStatus::InProgress)
        ->and($entry->progress_unit)->toBe(ProgressUnit::Views)
        ->and($entry->progress_current)->toBe(0)
        ->and($entry->progress_total)->toBe(1)
        ->and($entry->favorite)->toBeTrue()
        ->and((float) $entry->rating)->toBe(8.5)
        ->and($entry->title)->toBe('Dune')
        ->and($entry->creator)->toBe('Denis Villeneuve')
        ->and($entry->synopsis)->toBe('Paul Atreides llega a Arrakis.')
        ->and($entry->genres)->toBe(['Science Fiction', 'Adventure'])
        ->and($entry->metadata)->toBe(['runtime' => 155])
        ->and($entry->review_text)->toBe('Muy buena')
        ->and($entry->started_at?->toDateString())->toBe(today()->toDateString())
        ->and($entry->finished_at)->toBeNull();
});

it('fills the missing fields of an imported candidate from its source', function () {
    bindMediaStoreManager(new MediaSourceManager([new FakeMediaProvider]));

    $user = User::factory()->create();

    // A minimal candidate: only the identity and the title the dialog edited.
    $this->actingAs($user)->post('/multimedia', [
        'type' => 'movie',
        'external_source' => 'tmdb',
        'external_id' => '603',
        'title' => 'Dune (editada)',
    ])->assertRedirect(route('media.index'))
        ->assertSessionHas('success', 'Obra añadida.');

    $entry = MediaEntry::query()->sole();

    expect($entry->title)->toBe('Dune (editada)')
        ->and($entry->original_title)->toBe('Dune')
        ->and($entry->year)->toBe(2021)
        ->and($entry->creator)->toBe('Denis Villeneuve')
        ->and($entry->synopsis)->toBe('Paul Atreides llega a Arrakis.')
        ->and($entry->cover_url)->toBe('https://image.tmdb.org/t/p/w500/poster.jpg')
        ->and($entry->genres)->toBe(['Science Fiction'])
        ->and($entry->metadata)->toBe(['runtime' => 155])
        ->and($entry->progress_total)->toBe(1);
});

it('keeps the submitted fields over the copy of the source', function () {
    bindMediaStoreManager(new MediaSourceManager([new FakeMediaProvider]));

    $user = User::factory()->create();

    $this->actingAs($user)->post('/multimedia', [
        'type' => 'movie',
        'external_source' => 'tmdb',
        'external_id' => '603',
        'title' => 'Dune',
        'year' => 1999,
        'creator' => 'Autoría propia',
        'synopsis' => 'Sinopsis escrita a mano.',
    ])->assertRedirect(route('media.index'));

    $entry = MediaEntry::query()->sole();

    expect($entry->year)->toBe(1999)
        ->and($entry->creator)->toBe('Autoría propia')
        ->and($entry->synopsis)->toBe('Sinopsis escrita a mano.')
        // The fields the form left empty still come from the provider.
        ->and($entry->cover_url)->toBe('https://image.tmdb.org/t/p/w500/poster.jpg');
});

it('stores a manual entry with the defaults of its type', function () {
    $user = User::factory()->create();

    $this->actingAs($user)->post('/multimedia', mediaStorePayload([
        'type' => 'book',
        'title' => '  El nombre del viento  ',
        'creator' => 'Patrick Rothfuss',
        'review' => [],
    ]))->assertRedirect(route('media.index'))
        ->assertSessionHas('success', 'Obra añadida.');

    $entry = MediaEntry::query()->sole();

    expect($entry->user_id)->toBe($user->id)
        ->and($entry->type)->toBe(MediaType::Book)
        ->and($entry->external_source)->toBe(MediaSource::Manual)
        ->and($entry->external_id)->toBeNull()
        ->and($entry->title)->toBe('El nombre del viento')
        ->and($entry->status)->toBe(MediaStatus::Pending)
        ->and($entry->progress_unit)->toBe(ProgressUnit::Pages)
        ->and($entry->progress_total)->toBeNull()
        ->and($entry->progress_current)->toBe(0)
        ->and($entry->favorite)->toBeFalse()
        ->and($entry->review)->toBeNull()
        ->and($entry->review_text)->toBeNull()
        ->and($entry->started_at)->toBeNull()
        ->and($entry->finished_at)->toBeNull();
});

it('stamps finished_at when the entry is completed', function () {
    $this->actingAs(User::factory()->create())->post('/multimedia', mediaStorePayload([
        'type' => 'game',
        'title' => 'Hades',
        'status' => 'completed',
        'progress_current' => 40,
        'progress_total' => 40,
    ]))->assertRedirect(route('media.index'));

    $entry = MediaEntry::query()->sole();

    expect($entry->status)->toBe(MediaStatus::Completed)
        ->and($entry->progress_unit)->toBe(ProgressUnit::Hours)
        ->and($entry->progress_current)->toBe(40)
        ->and($entry->progress_total)->toBe(40)
        ->and($entry->finished_at?->toDateString())->toBe(today()->toDateString());
});

it('clamps progress into the total', function () {
    $this->actingAs(User::factory()->create())->post('/multimedia', mediaStorePayload([
        'type' => 'game',
        'title' => 'Celeste',
        'progress_current' => 999,
        'progress_total' => 10,
    ]))->assertRedirect(route('media.index'));

    expect(MediaEntry::query()->sole()->progress_current)->toBe(10);
});

it('truncates pathological provider strings instead of rejecting them', function () {
    $this->actingAs(User::factory()->create())->post('/multimedia', mediaStorePayload([
        'title' => str_repeat('A', 300),
        'creator' => str_repeat('B', 300),
        'genres' => array_fill(0, 25, str_repeat('G', 70)),
    ]))->assertRedirect(route('media.index'));

    $entry = MediaEntry::query()->sole();

    expect(mb_strlen($entry->title))->toBe(255)
        ->and(mb_strlen($entry->creator))->toBe(255)
        ->and($entry->genres)->toHaveCount(20)
        ->and(mb_strlen($entry->genres[0]))->toBe(60);
});

it('rejects a duplicate source and external id for the same user', function () {
    $user = User::factory()->create();
    MediaEntry::factory()->create([
        'user_id' => $user->id,
        'external_source' => MediaSource::Tmdb,
        'external_id' => '603',
    ]);

    $this->actingAs($user)->postJson('/multimedia', mediaStorePayload([
        'external_source' => 'tmdb',
        'external_id' => '603',
    ]))->assertStatus(422)
        ->assertJsonValidationErrors('external_id');

    expect(MediaEntry::query()->forUser($user)->count())->toBe(1);
});

it('allows the same external id for another user', function () {
    bindMediaStoreManager(new MediaSourceManager([]));

    MediaEntry::factory()->create([
        'external_source' => MediaSource::Tmdb,
        'external_id' => '603',
    ]);

    $this->actingAs(User::factory()->create())->post('/multimedia', mediaStorePayload([
        'external_source' => 'tmdb',
        'external_id' => '603',
    ]))->assertRedirect(route('media.index'));

    expect(MediaEntry::query()->where('external_source', 'tmdb')->count())->toBe(2);
});

it('allows two manual rows with the same title', function () {
    $user = User::factory()->create();
    $payload = mediaStorePayload(['title' => 'Dune']);

    $this->actingAs($user)->post('/multimedia', $payload)->assertRedirect(route('media.index'));
    $this->actingAs($user)->post('/multimedia', $payload)->assertRedirect(route('media.index'));

    $entries = MediaEntry::query()->forUser($user)->get();

    expect($entries)->toHaveCount(2)
        ->and($entries->every(fn (MediaEntry $entry): bool => $entry->external_id === null))->toBeTrue();
});

it('rejects a manual entry that carries an external id', function () {
    $user = User::factory()->create();
    MediaEntry::factory()->create([
        'user_id' => $user->id,
        'external_source' => MediaSource::Manual,
        'external_id' => 'abc',
        'title' => 'Dune',
    ]);

    $this->actingAs($user)->postJson('/multimedia', mediaStorePayload([
        'title' => 'Dune',
        'external_id' => 'abc',
    ]))->assertStatus(422)
        ->assertJsonValidationErrors('external_id');

    expect(MediaEntry::query()->forUser($user)->count())->toBe(1);
});

it('accepts a manual entry without an external id', function () {
    $this->actingAs(User::factory()->create())->post('/multimedia', mediaStorePayload([
        'title' => 'Dune',
        'external_id' => null,
    ]))->assertRedirect(route('media.index'));

    $entry = MediaEntry::query()->sole();

    expect($entry->external_source)->toBe(MediaSource::Manual)
        ->and($entry->external_id)->toBeNull();
});

it('rejects a source that does not belong to the media type', function () {
    $this->actingAs(User::factory()->create())->postJson('/multimedia', mediaStorePayload([
        'type' => 'book',
        'external_source' => 'tmdb',
        'external_id' => '603',
    ]))->assertStatus(422)
        ->assertJsonValidationErrors('external_source');

    expect(MediaEntry::query()->count())->toBe(0);
});

it('rejects a mismatched source even without an external id', function () {
    $this->actingAs(User::factory()->create())->postJson('/multimedia', mediaStorePayload([
        'type' => 'book',
        'external_source' => 'tmdb',
        'external_id' => null,
    ]))->assertStatus(422)
        ->assertJsonValidationErrors('external_source');

    expect(MediaEntry::query()->count())->toBe(0);
});

it('requires an external id when the source is remote', function () {
    $this->actingAs(User::factory()->create())->postJson('/multimedia', mediaStorePayload([
        'type' => 'movie',
        'external_source' => 'tmdb',
        'external_id' => null,
    ]))->assertStatus(422)
        ->assertJsonValidationErrors('external_id');

    expect(MediaEntry::query()->count())->toBe(0);
});

it('rejects invalid rating, year and status values', function (array $overrides, string $field) {
    $this->actingAs(User::factory()->create())
        ->postJson('/multimedia', mediaStorePayload($overrides))
        ->assertStatus(422)
        ->assertJsonValidationErrors($field);
})->with([
    'rating above ten' => [['rating' => 11], 'rating'],
    'year zero' => [['year' => 0], 'year'],
    'unknown status' => [['status' => 'watching'], 'status'],
]);

it('falls back to the submitted metadata when the source lookup fails', function () {
    config(['media.tmdb.key' => 'test-key']);
    Http::fake(['*' => Http::response([], 500)]);

    $this->actingAs(User::factory()->create())->post('/multimedia', mediaStorePayload([
        'external_source' => 'tmdb',
        'external_id' => '603',
        'title' => 'Dune',
        'synopsis' => 'Paul Atreides llega a Arrakis.',
        'metadata' => ['runtime' => 155],
    ]))->assertRedirect(route('media.index'));

    Http::assertSent(fn ($request): bool => str_contains($request->url(), '/movie/603'));

    $entry = MediaEntry::query()->sole();

    expect($entry->title)->toBe('Dune')
        ->and($entry->synopsis)->toBe('Paul Atreides llega a Arrakis.')
        ->and($entry->metadata)->toBe(['runtime' => 155])
        ->and($entry->external_id)->toBe('603');
});

it('redirects to the filtered library when return_to is present', function () {
    $this->actingAs(User::factory()->create())->post('/multimedia', mediaStorePayload([
        'return_to' => '/multimedia?type=anime&status=in_progress',
    ]))->assertRedirect('/multimedia?type=anime&status=in_progress')
        ->assertSessionHas('success', 'Obra añadida.');

    expect(MediaEntry::query()->count())->toBe(1);
});

it('accepts a trailing slash in return_to', function () {
    $this->actingAs(User::factory()->create())->post('/multimedia', mediaStorePayload([
        'return_to' => '/multimedia/?type=anime',
    ]))->assertRedirect('/multimedia/?type=anime');

    expect(MediaEntry::query()->count())->toBe(1);
});

it('rejects a return_to outside the multimedia area', function (string $returnTo) {
    $this->actingAs(User::factory()->create())
        ->postJson('/multimedia', mediaStorePayload(['return_to' => $returnTo]))
        ->assertStatus(422)
        ->assertJsonValidationErrors('return_to');

    expect(MediaEntry::query()->count())->toBe(0);
})->with([
    'external url' => ['https://evil.example.com/multimedia'],
    'protocol relative' => ['//evil.example.com/multimedia'],
    'other area' => ['/finance?tab=1'],
    'traversal' => ['/multimedia/../finance'],
    'suffix' => ['/multimediafoo'],
]);

it('redirects guests to the login page', function () {
    $this->post('/multimedia', mediaStorePayload())
        ->assertRedirect('/login');

    expect(MediaEntry::query()->count())->toBe(0);
});
