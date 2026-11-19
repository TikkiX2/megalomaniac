<?php

declare(strict_types=1);

use App\Media\Enums\MediaStatus;
use App\Media\Enums\MediaType;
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
function mediaReviewEntry(User $user, array $overrides = []): MediaEntry
{
    return MediaEntry::factory()->create(array_merge(['user_id' => $user->id], $overrides));
}

/**
 * A minimal Yoopta document, matching the shape the editor persists.
 *
 * @return array<string, mixed>
 */
function mediaReviewDocument(string $text): array
{
    return [
        'block-1' => [
            'id' => 'block-1',
            'type' => 'Paragraph',
            'value' => [['children' => [['text' => $text]]]],
        ],
    ];
}

it('saves the review document and derives its plain text', function () {
    $user = User::factory()->create();
    $entry = mediaReviewEntry($user);
    $review = mediaReviewDocument('Una reseña con criterio.');

    $this->actingAs($user)
        ->patchJson('/multimedia/'.$entry->id.'/review', ['review' => $review])
        ->assertOk();

    $entry->refresh();

    expect($entry->review)->toBe($review)
        ->and($entry->review_text)->toBe('Una reseña con criterio.');
});

it('answers with the derived text, the excerpt and the timestamp', function () {
    $user = User::factory()->create();
    $entry = mediaReviewEntry($user);

    $response = $this->actingAs($user)->patchJson(
        route('media.review', $entry),
        ['review' => mediaReviewDocument('La mejor del año.')],
    );

    $response->assertOk();

    $entry->refresh();

    // Exactly these three keys: the autosave UI merges them into the open
    // sheet, so an extra or missing field would desync the payload.
    $response->assertExactJson([
        'review_text' => 'La mejor del año.',
        'review_excerpt' => 'La mejor del año.',
        'updated_at' => $entry->updated_at?->toIso8601String(),
    ]);
});

it('truncates the excerpt without truncating the stored text', function () {
    $user = User::factory()->create();
    $entry = mediaReviewEntry($user);
    $long = trim(str_repeat('palabra ', 40));

    $response = $this->actingAs($user)->patchJson(
        '/multimedia/'.$entry->id.'/review',
        ['review' => mediaReviewDocument($long)],
    );

    $response->assertOk();

    $entry->refresh();
    $excerpt = (string) $response->json('review_excerpt');

    expect($entry->review_text)->toBe($long)
        ->and($response->json('review_text'))->toBe($long)
        ->and($excerpt)->not->toBe($long)
        ->and($excerpt)->toEndWith('...')
        ->and($long)->toStartWith(rtrim(mb_substr($excerpt, 0, -3)));
});

it('clears the review and its derived text when null is sent', function () {
    $user = User::factory()->create();
    $entry = mediaReviewEntry($user, ['review' => mediaReviewDocument('Se va.')]);

    expect($entry->review_text)->toBe('Se va.');

    $this->actingAs($user)
        ->patchJson(route('media.review', $entry), ['review' => null])
        ->assertOk()
        ->assertJson([
            'review_text' => null,
            'review_excerpt' => null,
        ]);

    $entry->refresh();

    expect($entry->review)->toBeNull()
        ->and($entry->review_text)->toBeNull();
});

it('treats an empty document as a cleared review', function () {
    $user = User::factory()->create();
    $entry = mediaReviewEntry($user, ['review' => mediaReviewDocument('Se va.')]);

    $this->actingAs($user)
        ->patchJson('/multimedia/'.$entry->id.'/review', ['review' => []])
        ->assertOk()
        ->assertJson(['review_text' => null, 'review_excerpt' => null]);

    $entry->refresh();

    expect($entry->review)->toBeNull()
        ->and($entry->review_text)->toBeNull();
});

it('changes only the review when autosaving', function () {
    $user = User::factory()->create();
    $entry = mediaReviewEntry($user, [
        'type' => MediaType::Anime,
        'status' => MediaStatus::Completed,
        'rating' => 8.5,
        'review' => mediaReviewDocument('Borrador.'),
        'favorite' => true,
        'progress_current' => 24,
        'progress_total' => 24,
        'started_at' => today()->subDays(10),
        'finished_at' => today()->subDay(),
    ]);

    $this->actingAs($user)
        ->patchJson('/multimedia/'.$entry->id.'/review', [
            'review' => mediaReviewDocument('Versión final.'),
            'rating' => 1,
            'status' => 'pending',
            'favorite' => false,
            'progress_current' => 2,
            'title' => 'Otro título',
        ])
        ->assertOk();

    $originalTitle = $entry->title;
    $entry->refresh();

    expect($entry->review_text)->toBe('Versión final.')
        ->and((float) $entry->rating)->toBe(8.5)
        ->and($entry->status)->toBe(MediaStatus::Completed)
        ->and($entry->favorite)->toBeTrue()
        ->and($entry->progress_current)->toBe(24)
        ->and($entry->finished_at?->toDateString())->toBe(today()->subDay()->toDateString())
        ->and($entry->title)->toBe($originalTitle);
});

it('hides the review endpoint from other users', function () {
    $owner = User::factory()->create();
    $intruder = User::factory()->create();
    $entry = mediaReviewEntry($owner, ['review' => mediaReviewDocument('Mía.')]);

    $this->actingAs($intruder)
        ->patchJson('/multimedia/'.$entry->id.'/review', ['review' => mediaReviewDocument('Robada.')])
        ->assertNotFound();

    $entry->refresh();

    expect($entry->review_text)->toBe('Mía.');
});

it('redirects guests to the login page', function () {
    $entry = mediaReviewEntry(User::factory()->create());

    $this->patch('/multimedia/'.$entry->id.'/review', ['review' => mediaReviewDocument('Anónima.')])
        ->assertRedirect('/login');

    expect($entry->refresh()->review_text)->toBeNull();
});

it('rejects a body that is not a review document', function () {
    $user = User::factory()->create();
    $entry = mediaReviewEntry($user, ['review' => mediaReviewDocument('Intacta.')]);

    $this->actingAs($user)
        ->patchJson('/multimedia/'.$entry->id.'/review', ['review' => 'texto plano'])
        ->assertStatus(422)
        ->assertJsonValidationErrors('review');

    $this->actingAs($user)
        ->patchJson('/multimedia/'.$entry->id.'/review', [])
        ->assertStatus(422)
        ->assertJsonValidationErrors('review');

    $entry->refresh();

    expect($entry->review_text)->toBe('Intacta.');
});
