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
 * The pinned summary shape of the index props, in order.
 *
 * @return array<int, string>
 */
function mediaLibrarySummaryKeys(): array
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

/**
 * @param  array<string, mixed>  $overrides
 */
function mediaLibraryEntry(User $user, array $overrides = []): MediaEntry
{
    return MediaEntry::factory()->create(array_merge(['user_id' => $user->id], $overrides));
}

/**
 * A minimal Yoopta document, matching the shape the editor persists.
 *
 * @return array<string, mixed>
 */
function mediaLibraryReview(string $text): array
{
    return [
        'block-1' => [
            'id' => 'block-1',
            'type' => 'Paragraph',
            'value' => [['children' => [['text' => $text]]]],
        ],
    ];
}

it('lists only the entries of the current user', function () {
    $user = User::factory()->create();
    $other = User::factory()->create();

    mediaLibraryEntry($user, ['title' => 'Dune']);
    mediaLibraryEntry($user, ['title' => 'Hades', 'type' => MediaType::Game, 'progress_unit' => ProgressUnit::Hours]);
    mediaLibraryEntry($other, ['title' => 'Frankenstein', 'type' => MediaType::Book]);

    $this->actingAs($user)->get('/multimedia?view=grid')
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('media/Index', false)
            ->has('entries', 2)
            ->where('counts.total', 2)
            ->where('entries', fn ($entries): bool => $entries->pluck('title')->sort()->values()->all() === ['Dune', 'Hades']));
});

it('filters by type, status and favorite', function () {
    $user = User::factory()->create();

    mediaLibraryEntry($user, [
        'title' => 'Frieren',
        'type' => MediaType::Anime,
        'status' => MediaStatus::Completed,
        'favorite' => true,
    ]);
    mediaLibraryEntry($user, [
        'title' => 'Dune',
        'type' => MediaType::Movie,
        'status' => MediaStatus::Pending,
        'favorite' => false,
    ]);
    mediaLibraryEntry($user, [
        'title' => 'Hades',
        'type' => MediaType::Game,
        'status' => MediaStatus::Completed,
        'favorite' => true,
    ]);

    $this->actingAs($user)->get('/multimedia?view=grid&type=anime')
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('entries', fn ($entries): bool => $entries->pluck('title')->all() === ['Frieren'])
            ->where('filters.type', 'anime'));

    $this->actingAs($user)->get('/multimedia?view=grid&status=completed')
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('entries', fn ($entries): bool => $entries->pluck('title')->sort()->values()->all() === ['Frieren', 'Hades'])
            ->where('filters.status', 'completed'));

    $this->actingAs($user)->get('/multimedia?view=grid&favorite=1')
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('entries', fn ($entries): bool => $entries->pluck('title')->sort()->values()->all() === ['Frieren', 'Hades'])
            ->where('filters.favorite', true));
});

it('searches titles, creators and review text', function () {
    $user = User::factory()->create();

    mediaLibraryEntry($user, ['title' => 'Dune']);
    mediaLibraryEntry($user, ['title' => 'Arrival', 'creator' => 'Denis Villeneuve']);
    mediaLibraryEntry($user, [
        'title' => 'Annihilation',
        'review' => mediaLibraryReview('Una película sobre Arrakis y el faro.'),
    ]);
    mediaLibraryEntry($user, ['title' => 'Hades']);

    $this->actingAs($user)->get('/multimedia?view=grid&q=dune')
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('entries', fn ($entries): bool => $entries->pluck('title')->all() === ['Dune'])
            ->where('filters.q', 'dune'));

    $this->actingAs($user)->get('/multimedia?view=grid&q=villeneuve')
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('entries', fn ($entries): bool => $entries->pluck('title')->all() === ['Arrival']));

    $this->actingAs($user)->get('/multimedia?view=grid&q=arrakis')
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('entries', fn ($entries): bool => $entries->pluck('title')->all() === ['Annihilation']));
});

it('does not treat the search text as a like pattern', function () {
    $user = User::factory()->create();

    mediaLibraryEntry($user, ['title' => 'Dune']);
    mediaLibraryEntry($user, ['title' => 'Arrival']);

    // Before escaping, `%` matched the whole library and `_` matched any
    // single character, so a literal search widened instead of narrowing.
    $this->actingAs($user)->get('/multimedia?view=grid&q=%')
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->has('entries', 0)
            ->where('filters.q', '%'));

    $this->actingAs($user)->get('/multimedia?view=grid&q=D_ne')
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->has('entries', 0));

    $this->actingAs($user)->get('/multimedia?view=grid&q=Dune')
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->has('entries', 1));
});

it('counts every entry of the user regardless of filters', function () {
    $user = User::factory()->create();

    mediaLibraryEntry($user, ['type' => MediaType::Anime, 'status' => MediaStatus::Completed]);
    mediaLibraryEntry($user, ['type' => MediaType::Movie, 'status' => MediaStatus::Pending]);
    mediaLibraryEntry(User::factory()->create(), ['type' => MediaType::Anime, 'status' => MediaStatus::Completed]);

    $this->actingAs($user)->get('/multimedia?view=grid&type=movie')
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->has('entries', 1)
            ->where('counts.total', 2)
            ->where('counts.by_type', fn ($byType): bool => $byType->keys()->sort()->values()->all() === collect(MediaType::values())->sort()->values()->all())
            ->where('counts.by_type.anime', 1)
            ->where('counts.by_type.movie', 1)
            ->where('counts.by_type.book', 0)
            ->where('counts.by_type.manga', 0)
            ->where('counts.by_type.album', 0)
            ->where('counts.by_type.game', 0)
            ->where('counts.by_status', fn ($byStatus): bool => $byStatus->keys()->sort()->values()->all() === collect(MediaStatus::values())->sort()->values()->all())
            ->where('counts.by_status.completed', 1)
            ->where('counts.by_status.pending', 1)
            ->where('counts.by_status.in_progress', 0)
            ->where('counts.by_status.dropped', 0));
});

it('ignores malformed filter values instead of failing', function () {
    $user = User::factory()->create();

    mediaLibraryEntry($user, ['title' => 'Dune']);

    $this->actingAs($user)->get('/multimedia?view=grid&q[]=dune&type[]=movie&status[]=completed&tag[]=3&tag[]=4')
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->has('entries', 1)
            ->where('filters', [
                'q' => '',
                'type' => null,
                'status' => null,
                'favorite' => false,
                'tag' => null,
            ]));
});

it('uses the most recently updated in progress entry as the hero', function () {
    $user = User::factory()->create();

    // The hero gets the lower id on purpose: the expected pick is the newest
    // `updated_at`, not the last inserted row.
    $hero = mediaLibraryEntry($user, ['title' => 'Reciente', 'status' => MediaStatus::InProgress]);
    $hero->forceFill(['updated_at' => now()->subMinutes(10)])->save();

    $newerId = mediaLibraryEntry($user, ['title' => 'Antigua', 'status' => MediaStatus::InProgress]);
    $newerId->forceFill(['updated_at' => now()->subHour()])->save();

    mediaLibraryEntry($user, [
        'title' => 'Terminada',
        'status' => MediaStatus::Completed,
        'finished_at' => today(),
    ]);

    expect($newerId->id)->toBeGreaterThan($hero->id);

    $this->actingAs($user)->get('/multimedia')
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('hero.id', $hero->id)
            ->where('hero.title', 'Reciente'));
});

it('renders a null hero when nothing is in progress', function () {
    $user = User::factory()->create();

    mediaLibraryEntry($user, ['status' => MediaStatus::Pending]);
    mediaLibraryEntry($user, ['status' => MediaStatus::Completed, 'finished_at' => today()]);

    $this->actingAs($user)->get('/multimedia')
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('hero', null));
});

it('renders the pinned index props', function () {
    $user = User::factory()->create();

    mediaLibraryEntry($user, [
        'type' => MediaType::Anime,
        'external_source' => MediaSource::AniList,
        'external_id' => '21',
        'title' => 'One Piece',
        'year' => 1999,
        'creator' => 'Eiichiro Oda',
        'cover_url' => 'https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/21.jpg',
        'status' => MediaStatus::InProgress,
        'rating' => 8,
        'review' => mediaLibraryReview('Texto de la reseña'),
        'favorite' => true,
        'progress_current' => 5,
        'progress_total' => 10,
        'progress_unit' => ProgressUnit::Episodes,
    ]);

    $this->actingAs($user)->get('/multimedia?view=grid&q=one&type=anime&status=in_progress&favorite=1')
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('media/Index', false)
            ->has('entries', 1)
            ->where('entries.0', fn ($entry): bool => $entry->keys()->all() === mediaLibrarySummaryKeys())
            ->where('entries.0.type', 'anime')
            ->where('entries.0.type_label', 'Anime')
            ->where('entries.0.status', 'in_progress')
            ->where('entries.0.status_label', 'En curso')
            ->where('entries.0.rating', 8)
            ->where('entries.0.progress_percent', 50)
            ->where('entries.0.progress_unit', 'episodes')
            ->where('entries.0.unit_label', 'episodios')
            ->where('entries.0.favorite', true)
            ->where('entries.0.review_excerpt', 'Texto de la reseña')
            ->where('entries.0.external_source', 'anilist')
            ->where('entries.0.external_source_label', 'AniList')
            ->where('filters', [
                'q' => 'one',
                'type' => 'anime',
                'status' => 'in_progress',
                'favorite' => true,
                'tag' => null,
            ])
            ->has('counts')
            ->has('hero')
            ->has('options.types', 6)
            ->has('options.statuses', 4)
            ->where('options.types.0', ['value' => 'movie', 'label' => 'Película'])
            ->where('options.statuses.0', ['value' => 'pending', 'label' => 'Pendiente']));
});

it('redirects guests to the login page', function () {
    $this->get('/multimedia')->assertRedirect('/login');
});
