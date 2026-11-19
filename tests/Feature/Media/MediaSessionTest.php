<?php

use App\Media\Enums\MediaStatus;
use App\Media\Enums\ProgressUnit;
use App\Models\MediaEntry;
use App\Models\MediaSession;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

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
