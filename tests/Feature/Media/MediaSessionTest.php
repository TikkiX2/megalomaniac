<?php

use App\Media\Enums\MediaStatus;
use App\Media\Enums\ProgressUnit;
use App\Models\MediaEntry;
use App\Models\MediaSession;
use App\Models\User;
use App\Services\Media\MediaEntryService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Illuminate\Validation\ValidationException;
use Inertia\Testing\AssertableInertia;

beforeEach(function (): void {
    Queue::fake();
    Http::preventStrayRequests();
});

uses(RefreshDatabase::class);

/**
 * @param  array<string, mixed>  $overrides
 */
function mediaSessionEntry(User $user, array $overrides = []): MediaEntry
{
    return MediaEntry::factory()->create(array_merge(['user_id' => $user->id], $overrides));
}

/**
 * A minimal Yoopta document, matching the shape the editor persists.
 *
 * @return array<string, mixed>
 */
function mediaSessionReview(string $text): array
{
    return [
        'block-1' => [
            'id' => 'block-1',
            'type' => 'Paragraph',
            'value' => [['children' => [['text' => $text]]]],
        ],
    ];
}

it('starts a new cycle and snapshots the finished one', function () {
    $user = User::factory()->create();
    $review = mediaSessionReview('Segunda vuelta.');

    $entry = mediaSessionEntry($user, [
        'status' => MediaStatus::Completed,
        'rating' => 8.5,
        'review' => $review,
        'progress_current' => 12,
        'progress_total' => 12,
        'progress_unit' => ProgressUnit::Episodes,
        'started_at' => today()->subDays(30),
        'finished_at' => today()->subDays(2),
    ]);

    $this->actingAs($user)->post('/multimedia/'.$entry->id.'/repetir')
        ->assertRedirect()
        ->assertSessionHas('success', 'Nuevo ciclo iniciado.');

    $session = MediaSession::query()->sole();

    expect($session->media_entry_id)->toBe($entry->id)
        ->and($session->started_at?->toDateString())->toBe(today()->subDays(30)->toDateString())
        ->and($session->finished_at?->toDateString())->toBe(today()->subDays(2)->toDateString())
        ->and((float) $session->rating)->toBe(8.5)
        ->and($session->review)->toBe($review)
        ->and($session->review_text)->toBe('Segunda vuelta.')
        ->and($session->progress_total)->toBe(12)
        ->and($session->progress_unit)->toBe(ProgressUnit::Episodes);

    $entry->refresh();

    expect($entry->status)->toBe(MediaStatus::InProgress)
        ->and($entry->progress_current)->toBe(0)
        ->and($entry->progress_total)->toBe(12)
        ->and($entry->progress_unit)->toBe(ProgressUnit::Episodes)
        ->and($entry->started_at?->toDateString())->toBe(today()->toDateString())
        ->and($entry->finished_at)->toBeNull()
        ->and($entry->rating)->toBeNull()
        ->and($entry->review)->toBeNull()
        ->and($entry->review_text)->toBeNull();
});

it('exposes the sessions of an entry newest first', function () {
    $user = User::factory()->create();
    $entry = mediaSessionEntry($user, ['status' => MediaStatus::Completed]);

    $older = MediaSession::factory()->create([
        'media_entry_id' => $entry->id,
        'created_at' => now()->subDay(),
        'updated_at' => now()->subDay(),
    ]);
    $newer = MediaSession::factory()->create([
        'media_entry_id' => $entry->id,
        'created_at' => now(),
        'updated_at' => now(),
    ]);

    expect($entry->sessions()->pluck('id')->all())->toBe([$newer->id, $older->id])
        ->and($entry->sessions)->toHaveCount(2);
});

it('refuses a second repeat until the new cycle is finished', function () {
    $user = User::factory()->create();
    $entry = mediaSessionEntry($user, ['status' => MediaStatus::Completed]);

    $this->actingAs($user)->post('/multimedia/'.$entry->id.'/repetir')->assertRedirect();

    $this->actingAs($user)
        ->postJson('/multimedia/'.$entry->id.'/repetir')
        ->assertStatus(422)
        ->assertJsonValidationErrors('status');

    expect(MediaSession::query()->count())->toBe(1)
        ->and($entry->refresh()->status)->toBe(MediaStatus::InProgress);
});

it('re-reads the locked row instead of trusting the instance it is given', function () {
    $user = User::factory()->create();
    $entry = mediaSessionEntry($user, ['status' => MediaStatus::Completed]);

    // A copy loaded before another request moved the row on: it still says
    // `completed`, while the row is already on the next cycle.
    $stale = MediaEntry::query()->findOrFail($entry->id);
    $entry->status = MediaStatus::InProgress;
    $entry->save();

    expect($stale->status)->toBe(MediaStatus::Completed);

    // `lockForUpdate()` is a no-op on SQLite, so the concurrency it protects
    // cannot be reproduced here; this proves the read inside the transaction
    // is the one that decides, which is what makes the lock meaningful.
    expect(fn () => app(MediaEntryService::class)->repeat($stale))
        ->toThrow(ValidationException::class);

    expect(MediaSession::query()->count())->toBe(0)
        ->and($entry->refresh()->status)->toBe(MediaStatus::InProgress);
});

it('refuses to repeat an entry that is not finished', function (MediaStatus $status) {
    $user = User::factory()->create();
    $entry = mediaSessionEntry($user, ['status' => $status]);

    $this->actingAs($user)
        ->postJson('/multimedia/'.$entry->id.'/repetir')
        ->assertStatus(422)
        ->assertJsonValidationErrors('status');

    expect(MediaSession::query()->count())->toBe(0)
        ->and($entry->refresh()->status)->toBe($status);
})->with([
    'pending' => MediaStatus::Pending,
    'in progress' => MediaStatus::InProgress,
    'dropped' => MediaStatus::Dropped,
]);

it('answers 404 for the entry of another user', function () {
    $owner = User::factory()->create();
    $intruder = User::factory()->create();
    $entry = mediaSessionEntry($owner, ['status' => MediaStatus::Completed]);

    $this->actingAs($intruder)->post('/multimedia/'.$entry->id.'/repetir')->assertNotFound();

    expect(MediaSession::query()->count())->toBe(0)
        ->and($entry->refresh()->status)->toBe(MediaStatus::Completed);
});

it('redirects guests to the login page', function () {
    $entry = mediaSessionEntry(User::factory()->create(), ['status' => MediaStatus::Completed]);

    $this->post('/multimedia/'.$entry->id.'/repetir')->assertRedirect('/login');
});

it('includes the finished cycles in the detail payload', function () {
    $user = User::factory()->create();
    $entry = mediaSessionEntry($user, ['status' => MediaStatus::InProgress]);

    $older = MediaSession::factory()->create([
        'media_entry_id' => $entry->id,
        'started_at' => today()->subDays(60),
        'finished_at' => today()->subDays(40),
        'rating' => 7.5,
        'review' => mediaSessionReview('Primera vuelta.'),
        'progress_total' => 12,
        'progress_unit' => ProgressUnit::Episodes,
        'created_at' => now()->subDay(),
        'updated_at' => now()->subDay(),
    ]);
    $newer = MediaSession::factory()->create([
        'media_entry_id' => $entry->id,
        'started_at' => today()->subDays(30),
        'finished_at' => today()->subDays(2),
        'rating' => 9.5,
        'review' => mediaSessionReview('Segunda vuelta.'),
        'progress_total' => 24,
        'progress_unit' => ProgressUnit::Pages,
        'created_at' => now(),
        'updated_at' => now(),
    ]);

    $this->actingAs($user)->getJson('/multimedia/'.$entry->id)
        ->assertOk()
        ->assertJsonPath('data.session_count', 2)
        ->assertJsonCount(2, 'data.sessions')
        ->assertJsonPath('data.sessions.0.id', $newer->id)
        ->assertJsonPath('data.sessions.0.started_at', today()->subDays(30)->toDateString())
        ->assertJsonPath('data.sessions.0.finished_at', today()->subDays(2)->toDateString())
        ->assertJsonPath('data.sessions.0.rating', 9.5)
        ->assertJsonPath('data.sessions.0.review_text', 'Segunda vuelta.')
        ->assertJsonPath('data.sessions.0.progress_total', 24)
        ->assertJsonPath('data.sessions.0.unit_label', 'páginas')
        ->assertJsonPath('data.sessions.0.created_at', $newer->created_at?->toIso8601String())
        ->assertJsonPath('data.sessions.1.id', $older->id)
        ->assertJsonPath('data.sessions.1.review_text', 'Primera vuelta.');
});

it('sends an empty history for an entry nobody repeated', function () {
    $user = User::factory()->create();
    $entry = mediaSessionEntry($user);

    $this->actingAs($user)->getJson('/multimedia/'.$entry->id)
        ->assertOk()
        ->assertJsonPath('data.session_count', 0)
        ->assertJsonPath('data.sessions', []);
});

it('counts the cycles of every entry in the library summaries', function () {
    $user = User::factory()->create();
    $entry = mediaSessionEntry($user, ['title' => 'Frieren']);
    mediaSessionEntry($user, ['title' => 'Dune']);

    MediaSession::factory()->count(2)->create(['media_entry_id' => $entry->id]);

    $this->actingAs($user)->get('/multimedia?view=grid')
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('entries', fn ($entries): bool => $entries
                ->pluck('session_count', 'title')
                ->sortKeys()
                ->all() === ['Dune' => 0, 'Frieren' => 2]));
});
