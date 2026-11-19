<?php

use App\Media\Enums\MediaSource;
use App\Media\Enums\MediaStatus;
use App\Media\Enums\MediaType;
use App\Media\Enums\ProgressUnit;
use App\Models\MediaEntry;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;

beforeEach(function (): void {
    Queue::fake();
    Http::preventStrayRequests();
});

uses(RefreshDatabase::class);

/**
 * @param  array<string, mixed>  $overrides
 */
function mediaActionEntry(User $user, array $overrides = []): MediaEntry
{
    return MediaEntry::factory()->create(array_merge(['user_id' => $user->id], $overrides));
}

/**
 * A minimal Yoopta document, matching the shape the editor persists.
 *
 * @return array<string, mixed>
 */
function mediaActionReview(string $text): array
{
    return [
        'block-1' => [
            'id' => 'block-1',
            'type' => 'Paragraph',
            'value' => [['children' => [['text' => $text]]]],
        ],
    ];
}

it('returns the full detail resource', function () {
    $user = User::factory()->create();
    $review = mediaActionReview('Muy buena');

    $entry = mediaActionEntry($user, [
        'type' => MediaType::Anime,
        'external_source' => MediaSource::AniList,
        'external_id' => '21',
        'title' => 'One Piece',
        'original_title' => 'ワンピース',
        'year' => 1999,
        'creator' => 'Eiichiro Oda',
        'synopsis' => 'Monkey D. Luffy busca el One Piece.',
        'cover_url' => 'https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/21.jpg',
        'genres' => ['Action', 'Adventure'],
        'metadata' => ['format' => 'TV'],
        'status' => MediaStatus::InProgress,
        'rating' => 9,
        'review' => $review,
        'favorite' => true,
        'progress_current' => 12,
        'progress_total' => 24,
        'progress_unit' => ProgressUnit::Episodes,
        'started_at' => today()->subDay(),
    ]);

    $this->actingAs($user)->getJson('/multimedia/'.$entry->id)
        ->assertOk()
        ->assertJsonStructure(['data' => [
            'id', 'type', 'type_label', 'title', 'year', 'creator', 'cover_url',
            'status', 'status_label', 'rating', 'progress_current', 'progress_total',
            'progress_unit', 'unit_label', 'progress_percent', 'favorite',
            'tags',
            'session_count',
            'review_excerpt', 'external_source', 'external_source_label', 'updated_at',
            'tag_ids',
            'review', 'original_title', 'synopsis', 'genres', 'metadata',
            'external_id', 'external_url', 'started_at', 'finished_at', 'created_at',
            'sessions',
        ]])
        ->assertJsonPath('data.id', $entry->id)
        ->assertJsonPath('data.type', 'anime')
        ->assertJsonPath('data.type_label', 'Anime')
        ->assertJsonPath('data.status', 'in_progress')
        ->assertJsonPath('data.status_label', 'En curso')
        ->assertJsonPath('data.rating', 9)
        ->assertJsonPath('data.progress_percent', 50)
        ->assertJsonPath('data.progress_unit', 'episodes')
        ->assertJsonPath('data.unit_label', 'episodios')
        ->assertJsonPath('data.external_source', 'anilist')
        ->assertJsonPath('data.external_source_label', 'AniList')
        ->assertJsonPath('data.external_id', '21')
        ->assertJsonPath('data.external_url', 'https://anilist.co/anime/21')
        ->assertJsonPath('data.original_title', 'ワンピース')
        ->assertJsonPath('data.synopsis', 'Monkey D. Luffy busca el One Piece.')
        ->assertJsonPath('data.genres', ['Action', 'Adventure'])
        ->assertJsonPath('data.metadata', ['format' => 'TV'])
        ->assertJsonPath('data.review', $review)
        ->assertJsonPath('data.review_excerpt', 'Muy buena')
        ->assertJsonPath('data.favorite', true)
        ->assertJsonPath('data.started_at', today()->subDay()->toDateString())
        ->assertJsonPath('data.finished_at', null);
});

it('builds the igdb url from the metadata slug', function () {
    $user = User::factory()->create();

    $entry = mediaActionEntry($user, [
        'type' => MediaType::Game,
        'external_source' => MediaSource::Igdb,
        'external_id' => '1029',
        'metadata' => ['slug' => 'hades'],
    ]);

    $this->actingAs($user)->getJson('/multimedia/'.$entry->id)
        ->assertOk()
        ->assertJsonPath('data.external_url', 'https://www.igdb.com/games/hades');
});

it('completes an entry without losing its rating, review or favorite', function () {
    $user = User::factory()->create();
    $review = mediaActionReview('Impecable');

    $entry = mediaActionEntry($user, [
        'status' => MediaStatus::InProgress,
        'rating' => 8.5,
        'review' => $review,
        'favorite' => true,
        'started_at' => today()->subDays(3),
        'progress_current' => 10,
        'progress_total' => 20,
        'progress_unit' => ProgressUnit::Episodes,
    ]);

    $this->actingAs($user)->patch('/multimedia/'.$entry->id, ['status' => 'completed'])
        ->assertRedirect();

    $entry->refresh();

    expect($entry->status)->toBe(MediaStatus::Completed)
        ->and($entry->finished_at?->toDateString())->toBe(today()->toDateString())
        ->and($entry->started_at?->toDateString())->toBe(today()->subDays(3)->toDateString())
        ->and((float) $entry->rating)->toBe(8.5)
        ->and($entry->review)->toBe($review)
        ->and($entry->review_text)->toBe('Impecable')
        ->and($entry->favorite)->toBeTrue()
        ->and($entry->progress_current)->toBe(10);
});

it('clears both dates when an entry goes back to pending', function () {
    $user = User::factory()->create();

    $entry = mediaActionEntry($user, [
        'status' => MediaStatus::Completed,
        'started_at' => today()->subDays(5),
        'finished_at' => today()->subDay(),
    ]);

    $this->actingAs($user)->patch('/multimedia/'.$entry->id, ['status' => 'pending'])
        ->assertRedirect();

    $entry->refresh();

    expect($entry->status)->toBe(MediaStatus::Pending)
        ->and($entry->started_at)->toBeNull()
        ->and($entry->finished_at)->toBeNull();
});

it('clears the finish date when a completed entry returns to in progress', function () {
    $user = User::factory()->create();

    $entry = mediaActionEntry($user, [
        'status' => MediaStatus::Completed,
        'started_at' => today()->subDays(4),
        'finished_at' => today()->subDay(),
    ]);

    $this->actingAs($user)->patch('/multimedia/'.$entry->id, ['status' => 'in_progress'])
        ->assertRedirect();

    $entry->refresh();

    expect($entry->status)->toBe(MediaStatus::InProgress)
        ->and($entry->finished_at)->toBeNull()
        ->and($entry->started_at?->toDateString())->toBe(today()->subDays(4)->toDateString());
});

it('starts the date when an entry becomes in progress without one', function () {
    $user = User::factory()->create();

    $entry = mediaActionEntry($user, [
        'status' => MediaStatus::Pending,
        'started_at' => null,
        'finished_at' => null,
    ]);

    $this->actingAs($user)->patch('/multimedia/'.$entry->id, ['status' => 'in_progress'])
        ->assertRedirect();

    $entry->refresh();

    expect($entry->status)->toBe(MediaStatus::InProgress)
        ->and($entry->started_at?->toDateString())->toBe(today()->toDateString())
        ->and($entry->finished_at)->toBeNull();
});

it('clears the rating when null is sent', function () {
    $user = User::factory()->create();
    $entry = mediaActionEntry($user, ['rating' => 7.5]);

    $this->actingAs($user)->patch('/multimedia/'.$entry->id, ['rating' => null])
        ->assertRedirect();

    expect($entry->refresh()->rating)->toBeNull();
});

it('updates the review text from a yoopta document', function () {
    $user = User::factory()->create();
    $entry = mediaActionEntry($user);
    $review = mediaActionReview('Una reseña con criterio.');

    $this->actingAs($user)->patch('/multimedia/'.$entry->id, ['review' => $review])
        ->assertRedirect();

    $entry->refresh();

    expect($entry->review)->toBe($review)
        ->and($entry->review_text)->toBe('Una reseña con criterio.');
});

it('clears the review document and its text', function () {
    $user = User::factory()->create();
    $entry = mediaActionEntry($user, ['review' => mediaActionReview('Se va.')]);

    $this->actingAs($user)->patch('/multimedia/'.$entry->id, ['review' => null])
        ->assertRedirect();

    $entry->refresh();

    expect($entry->review)->toBeNull()
        ->and($entry->review_text)->toBeNull();
});

it('ignores type, source and external id on update', function () {
    $user = User::factory()->create();
    $entry = mediaActionEntry($user, [
        'type' => MediaType::Book,
        'external_source' => MediaSource::Manual,
        'external_id' => null,
        'title' => 'El nombre del viento',
    ]);

    $this->actingAs($user)->patch('/multimedia/'.$entry->id, [
        'title' => 'El temor de un hombre sabio',
        'type' => 'anime',
        'external_source' => 'anilist',
        'external_id' => '999',
    ])->assertRedirect();

    $entry->refresh();

    expect($entry->title)->toBe('El temor de un hombre sabio')
        ->and($entry->type)->toBe(MediaType::Book)
        ->and($entry->external_source)->toBe(MediaSource::Manual)
        ->and($entry->external_id)->toBeNull();
});

it('updates the total and re-clamps the current progress', function () {
    $user = User::factory()->create();
    $entry = mediaActionEntry($user, [
        'status' => MediaStatus::InProgress,
        'progress_current' => 18,
        'progress_total' => 24,
        'progress_unit' => ProgressUnit::Episodes,
    ]);

    $this->actingAs($user)->patch('/multimedia/'.$entry->id, ['progress_total' => 12])
        ->assertRedirect();

    $entry->refresh();

    expect($entry->progress_total)->toBe(12)
        ->and($entry->progress_current)->toBe(12)
        ->and($entry->status)->toBe(MediaStatus::InProgress)
        ->and($entry->progress_unit)->toBe(ProgressUnit::Episodes);
});

it('clears the total while keeping the current progress', function () {
    $user = User::factory()->create();
    $entry = mediaActionEntry($user, [
        'status' => MediaStatus::InProgress,
        'progress_current' => 7,
        'progress_total' => 24,
        'progress_unit' => ProgressUnit::Pages,
    ]);

    $this->actingAs($user)->patch('/multimedia/'.$entry->id, ['progress_total' => null])
        ->assertRedirect();

    $entry->refresh();

    expect($entry->progress_total)->toBeNull()
        ->and($entry->progress_current)->toBe(7)
        ->and($entry->status)->toBe(MediaStatus::InProgress);
});

it('clamps progress to the total and completes the entry', function () {
    $user = User::factory()->create();
    $entry = mediaActionEntry($user, [
        'status' => MediaStatus::InProgress,
        'started_at' => today()->subDays(2),
        'progress_current' => 3,
        'progress_total' => 10,
        'progress_unit' => ProgressUnit::Episodes,
    ]);

    $this->actingAs($user)->post('/multimedia/'.$entry->id.'/progreso', ['current' => 999])
        ->assertRedirect();

    $entry->refresh();

    expect($entry->progress_current)->toBe(10)
        ->and($entry->status)->toBe(MediaStatus::Completed)
        ->and($entry->started_at?->toDateString())->toBe(today()->subDays(2)->toDateString())
        ->and($entry->finished_at?->toDateString())->toBe(today()->toDateString());
});

it('rejects a negative progress value', function () {
    $user = User::factory()->create();
    $entry = mediaActionEntry($user, [
        'status' => MediaStatus::InProgress,
        'progress_current' => 4,
        'progress_total' => 10,
    ]);

    $this->actingAs($user)->postJson('/multimedia/'.$entry->id.'/progreso', ['current' => -1])
        ->assertStatus(422)
        ->assertJsonValidationErrors('current');

    expect($entry->refresh()->progress_current)->toBe(4);
});

it('keeps an entry in progress when it has no total', function () {
    $user = User::factory()->create();
    $entry = mediaActionEntry($user, [
        'status' => MediaStatus::Pending,
        'progress_current' => 0,
        'progress_total' => null,
        'progress_unit' => ProgressUnit::Pages,
    ]);

    $this->actingAs($user)->post('/multimedia/'.$entry->id.'/progreso', ['current' => 12])
        ->assertRedirect();

    $entry->refresh();

    expect($entry->progress_current)->toBe(12)
        ->and($entry->status)->toBe(MediaStatus::InProgress)
        ->and($entry->started_at?->toDateString())->toBe(today()->toDateString())
        ->and($entry->finished_at)->toBeNull();
});

it('never completes an entry whose total is zero', function () {
    $user = User::factory()->create();
    $entry = mediaActionEntry($user, [
        'status' => MediaStatus::Pending,
        'progress_current' => 0,
        'progress_total' => 0,
    ]);

    $this->actingAs($user)->post('/multimedia/'.$entry->id.'/progreso', ['current' => 5])
        ->assertRedirect();

    $entry->refresh();

    expect($entry->progress_current)->toBe(5)
        ->and($entry->status)->toBe(MediaStatus::InProgress)
        ->and($entry->finished_at)->toBeNull();
});

it('hides the entries of other users from every action', function () {
    $owner = User::factory()->create();
    $intruder = User::factory()->create();
    $entry = mediaActionEntry($owner, ['title' => 'Dune']);

    $this->actingAs($intruder)->getJson('/multimedia/'.$entry->id)->assertNotFound();
    $this->actingAs($intruder)->patch('/multimedia/'.$entry->id, ['title' => 'Robada'])->assertNotFound();
    $this->actingAs($intruder)->post('/multimedia/'.$entry->id.'/progreso', ['current' => 1])->assertNotFound();
    $this->actingAs($intruder)->delete('/multimedia/'.$entry->id)->assertNotFound();

    expect($entry->refresh()->title)->toBe('Dune')
        ->and(MediaEntry::query()->count())->toBe(1);
});

it('deletes only the entry of the current user', function () {
    $user = User::factory()->create();
    $other = User::factory()->create();

    $mine = mediaActionEntry($user);
    $theirs = mediaActionEntry($other);

    $this->actingAs($user)->delete('/multimedia/'.$mine->id)
        ->assertRedirect(route('media.index'));

    expect(MediaEntry::query()->whereKey($mine->id)->exists())->toBeFalse()
        ->and(MediaEntry::query()->whereKey($theirs->id)->exists())->toBeTrue();
});

it('redirects guests to the login page', function () {
    $entry = mediaActionEntry(User::factory()->create());

    $this->get('/multimedia/'.$entry->id)->assertRedirect('/login');
});
