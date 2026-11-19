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
use Inertia\Testing\AssertableInertia;

uses(RefreshDatabase::class);

beforeEach(function (): void {
    Queue::fake();
    Http::preventStrayRequests();
    $this->withoutVite();
});

/**
 * The pinned summary shape consumed by the library views, in order.
 *
 * @return array<int, string>
 */
function mediaPagesSummaryKeys(): array
{
    return [
        'id', 'type', 'type_label', 'title', 'year', 'creator', 'cover_url',
        'status', 'status_label', 'rating', 'progress_current', 'progress_total',
        'progress_unit', 'unit_label', 'progress_percent', 'favorite',
        'tags',
        'session_count',
        'review_excerpt', 'external_source', 'external_source_label', 'updated_at',
    ];
}

it('renders the multimedia library page with the pinned props', function () {
    $user = User::factory()->create();

    MediaEntry::factory()->create([
        'user_id' => $user->id,
        'type' => MediaType::Anime,
        'title' => 'Frieren',
        'status' => MediaStatus::InProgress,
        'progress_current' => 3,
        'progress_total' => 12,
        'progress_unit' => ProgressUnit::Episodes,
        'rating' => 8,
        'external_source' => MediaSource::AniList,
        'external_id' => '154587',
    ]);

    MediaEntry::factory()->create([
        'user_id' => $user->id,
        'type' => MediaType::Book,
        'title' => 'Dune',
        'status' => MediaStatus::Pending,
    ]);

    $this->actingAs($user)->get('/multimedia?view=grid')
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('media/Index', false)
            ->has('entries', 2)
            ->where('entries.0', fn ($entry): bool => $entry->keys()->all() === mediaPagesSummaryKeys())
            ->has('options.types', 6)
            ->has('options.statuses', 4)
            ->where('options.types', fn ($types): bool => $types->pluck('value')->sort()->values()->all() === collect(MediaType::values())->sort()->values()->all())
            ->where('options.types', fn ($types): bool => $types->every(fn ($option): bool => is_array($option)
                && array_keys($option) === ['value', 'label']
                && is_string($option['label'])
                && $option['label'] !== ''))
            ->where('options.statuses', fn ($statuses): bool => $statuses->pluck('value')->sort()->values()->all() === collect(MediaStatus::values())->sort()->values()->all())
            ->where('options.statuses', fn ($statuses): bool => $statuses->every(fn ($option): bool => is_array($option)
                && array_keys($option) === ['value', 'label']
                && is_string($option['label'])
                && $option['label'] !== '')));
});

/**
 * A minimal Yoopta document, matching the shape the editor persists.
 *
 * @return array<string, mixed>
 */
function mediaPagesReview(string $text): array
{
    return [
        'block-1' => [
            'id' => 'block-1',
            'type' => 'Paragraph',
            'value' => [['children' => [['text' => $text]]]],
        ],
    ];
}

it('renders a null hero when nothing is in progress', function () {
    $user = User::factory()->create();

    MediaEntry::factory()->create([
        'user_id' => $user->id,
        'status' => MediaStatus::Pending,
    ]);

    $this->actingAs($user)->get('/multimedia')
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('media/Index', false)
            ->where('hero', null));
});

it('pins the hero to the most recently updated in-progress entry', function () {
    $user = User::factory()->create();

    MediaEntry::factory()->create([
        'user_id' => $user->id,
        'title' => 'Anterior',
        'status' => MediaStatus::InProgress,
        'updated_at' => now()->subDay(),
    ]);

    MediaEntry::factory()->create([
        'user_id' => $user->id,
        'type' => MediaType::Anime,
        'title' => 'Frieren',
        'status' => MediaStatus::InProgress,
        'progress_current' => 3,
        'progress_total' => 12,
        'progress_unit' => ProgressUnit::Episodes,
        'review' => mediaPagesReview('Una aventura tranquila y enorme.'),
        'rating' => 9,
        'updated_at' => now(),
    ]);

    $this->actingAs($user)->get('/multimedia')
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('media/Index', false)
            ->where('hero.title', 'Frieren')
            ->where('hero.status', MediaStatus::InProgress->value)
            ->where('hero.review_excerpt', 'Una aventura tranquila y enorme.')
            ->where('hero', fn ($summary): bool => $summary->keys()->all() === mediaPagesSummaryKeys()));
});
