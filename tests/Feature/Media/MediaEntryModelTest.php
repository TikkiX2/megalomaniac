<?php

use App\Media\Enums\MediaSource;
use App\Media\Enums\MediaStatus;
use App\Media\Enums\MediaType;
use App\Media\Enums\ProgressUnit;
use App\Models\MediaEntry;
use App\Models\User;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;

beforeEach(function (): void {
    Queue::fake();
    Http::preventStrayRequests();
});

it('casts enums, computes the review text and the progress percentage', function () {
    $entry = MediaEntry::factory()->create([
        'type' => MediaType::Anime,
        'external_source' => MediaSource::AniList,
        'external_id' => '21',
        'status' => MediaStatus::InProgress,
        'progress_current' => 5,
        'progress_total' => 10,
        'progress_unit' => ProgressUnit::Episodes,
        'review' => ['block-1' => ['id' => 'block-1', 'type' => 'Paragraph', 'value' => [['children' => [['text' => 'Muy buena']]]]]],
    ]);

    $fresh = $entry->fresh();

    expect($fresh->type)->toBe(MediaType::Anime)
        ->and($fresh->external_source)->toBe(MediaSource::AniList)
        ->and($fresh->status)->toBe(MediaStatus::InProgress)
        ->and($fresh->progress_unit)->toBe(ProgressUnit::Episodes)
        ->and($fresh->progressPercent())->toBe(50)
        ->and($fresh->review_text)->toBe('Muy buena')
        ->and($fresh->reviewExcerpt())->toBe('Muy buena');
});

it('recomputes the review text when the review changes', function () {
    $entry = MediaEntry::factory()->create(['review' => null]);

    expect($entry->review_text)->toBeNull();

    $entry->update(['review' => ['block-1' => ['id' => 'block-1', 'type' => 'Paragraph', 'value' => [['children' => [['text' => 'Otra vez']]]]]]]);

    expect($entry->fresh()->review_text)->toBe('Otra vez');
});

it('clears the derived review text when the review is emptied', function () {
    $entry = MediaEntry::factory()->create([
        'review' => ['block-1' => ['id' => 'block-1', 'type' => 'Paragraph', 'value' => [['children' => [['text' => 'Buenísima']]]]]],
    ]);

    expect($entry->review_text)->toBe('Buenísima');

    $entry->update(['review' => null]);

    $fresh = $entry->fresh();

    expect($fresh->review_text)->toBeNull()
        ->and($fresh->reviewExcerpt())->toBeNull();
});

it('rejects duplicate external ids for the same user', function () {
    $user = User::factory()->create();
    MediaEntry::factory()->create(['user_id' => $user->id, 'external_source' => MediaSource::Tmdb, 'external_id' => '603']);
    MediaEntry::factory()->create(['user_id' => $user->id, 'external_source' => MediaSource::Tmdb, 'external_id' => '603']);
})->throws(QueryException::class);

it('allows repeated manual titles with null external ids', function () {
    $user = User::factory()->create();

    MediaEntry::factory()->count(2)->create([
        'user_id' => $user->id,
        'external_source' => MediaSource::Manual,
        'external_id' => null,
        'title' => 'Dune',
    ]);

    expect(MediaEntry::query()->forUser($user)->count())->toBe(2);
});

it('scopes entries to a user', function () {
    $user = User::factory()->create();
    MediaEntry::factory()->create(['user_id' => $user->id]);
    MediaEntry::factory()->create();

    expect(MediaEntry::query()->forUser($user)->count())->toBe(1);
});

it('handles zero and null totals without dividing by zero', function () {
    expect(MediaEntry::factory()->make(['progress_total' => null, 'progress_current' => 3])->progressPercent())->toBe(0)
        ->and(MediaEntry::factory()->make(['progress_total' => 0, 'progress_current' => 3])->progressPercent())->toBe(0);
});
