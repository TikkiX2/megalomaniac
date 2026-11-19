<?php

use App\Media\Enums\MediaStatus;
use App\Media\Enums\MediaType;
use App\Models\MediaEntry;
use App\Models\MediaTag;
use App\Models\User;
use App\Services\Media\MediaTagService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Illuminate\Testing\TestResponse;
use Inertia\Testing\AssertableInertia;

uses(RefreshDatabase::class);

beforeEach(function (): void {
    Queue::fake();
    Http::preventStrayRequests();
    $this->withoutVite();
});

/**
 * @param  array<string, mixed>  $overrides
 */
function mediaPaginationEntry(User $user, array $overrides = []): MediaEntry
{
    return MediaEntry::factory()->create(array_merge(['user_id' => $user->id], $overrides));
}

/**
 * The `mergeProps` block of the last Inertia payload.
 *
 * @return array<int, string>
 */
function mediaPaginationMergeProps(TestResponse $response): array
{
    $page = $response->viewData('page');

    return $page['mergeProps'] ?? [];
}

/**
 * Ids of the summaries shipped in `entries`, in payload order.
 *
 * @return array<int, int>
 */
function mediaPaginationEntryIds(TestResponse $response): array
{
    $page = $response->viewData('page');

    return array_map(
        static fn (array $entry): int => (int) $entry['id'],
        $page['props']['entries'],
    );
}

it('paginates the list views sixty entries at a time', function () {
    $user = User::factory()->create();
    MediaEntry::factory()->count(65)->create(['user_id' => $user->id]);

    $first = $this->actingAs($user)->get('/multimedia?view=grid')
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('media/Index', false)
            ->where('view', 'grid')
            ->has('entries', 60)
            ->where('pagination.current_page', 1)
            ->where('pagination.last_page', 2)
            ->where('pagination.next_page', 2)
            ->where('pagination.total', 65)
            ->where('pagination.per_page', 60)
            ->where('shelves', null));

    expect(mediaPaginationMergeProps($first))->toBe(['entries']);

    $firstIds = mediaPaginationEntryIds($first);

    $second = $this->actingAs($user)->get('/multimedia?view=grid&page=2')
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->has('entries', 5)
            ->where('pagination.current_page', 2)
            ->where('pagination.last_page', 2)
            ->where('pagination.next_page', null)
            ->where('pagination.total', 65));

    $secondIds = mediaPaginationEntryIds($second);

    $allIds = MediaEntry::query()->orderBy('id')->pluck('id')->all();
    $expectedSecondPage = array_slice($allIds, 0, 5);
    sort($secondIds);

    expect($secondIds)->toBe($expectedSecondPage)
        ->and($firstIds)->toHaveCount(60)
        ->and(array_unique($firstIds))->toHaveCount(60)
        ->and(array_intersect($firstIds, $secondIds))->toBe([])
        ->and(array_merge($firstIds, $secondIds))->toHaveCount(65)
        ->and(mediaPaginationMergeProps($second))->toBe(['entries']);
});

it('builds the console shelves with a short preview and the filtered total', function () {
    $user = User::factory()->create();

    MediaEntry::factory()->count(15)->create(['user_id' => $user->id, 'status' => MediaStatus::Pending]);
    MediaEntry::factory()->count(20)->create(['user_id' => $user->id, 'status' => MediaStatus::InProgress]);
    MediaEntry::factory()->count(14)->create(['user_id' => $user->id, 'status' => MediaStatus::Completed]);
    MediaEntry::factory()->count(10)->create(['user_id' => $user->id, 'status' => MediaStatus::Dropped]);

    $response = $this->actingAs($user)->get('/multimedia')
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('media/Index', false)
            ->where('view', 'console')
            ->has('entries', 0)
            ->where('pagination', null)
            ->has('shelves', 4)
            ->has('shelves.pending.items', 12)
            ->where('shelves.pending.total', 15)
            ->has('shelves.in_progress.items', 12)
            ->where('shelves.in_progress.total', 20)
            ->has('shelves.completed.items', 12)
            ->where('shelves.completed.total', 14)
            ->has('shelves.dropped.items', 10)
            ->where('shelves.dropped.total', 10)
            ->where('shelves.pending.items', fn ($items): bool => $items->every(
                fn ($item): bool => $item['status'] === MediaStatus::Pending->value,
            ))
            ->where('shelves.in_progress.items', fn ($items): bool => $items->every(
                fn ($item): bool => $item['status'] === MediaStatus::InProgress->value,
            ))
            ->where('shelves.completed.items', fn ($items): bool => $items->every(
                fn ($item): bool => $item['status'] === MediaStatus::Completed->value,
            ))
            ->where('shelves.dropped.items', fn ($items): bool => $items->every(
                fn ($item): bool => $item['status'] === MediaStatus::Dropped->value,
            )));

    // Only the paginated views merge: the console replaces the whole payload.
    expect(mediaPaginationMergeProps($response))->toBe([]);
});

it('applies the filters to the paginated list and to the shelves', function () {
    $user = User::factory()->create();

    mediaPaginationEntry($user, ['title' => 'Frieren', 'type' => MediaType::Anime, 'status' => MediaStatus::Pending]);
    mediaPaginationEntry($user, ['title' => 'Dandadan', 'type' => MediaType::Anime, 'status' => MediaStatus::Pending]);
    mediaPaginationEntry($user, ['title' => 'Monster', 'type' => MediaType::Anime, 'status' => MediaStatus::Completed]);
    mediaPaginationEntry($user, ['title' => 'Dune', 'type' => MediaType::Movie, 'status' => MediaStatus::Pending]);
    mediaPaginationEntry($user, ['title' => 'Arrival', 'type' => MediaType::Movie, 'status' => MediaStatus::Completed]);

    $this->actingAs($user)->get('/multimedia?view=list&type=anime')
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('view', 'list')
            ->where('filters.type', 'anime')
            ->has('entries', 3)
            ->where('pagination.total', 3)
            ->where('entries', fn ($entries): bool => $entries->every(
                fn ($entry): bool => $entry['type'] === MediaType::Anime->value,
            )));

    $this->actingAs($user)->get('/multimedia?view=console&type=anime')
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('view', 'console')
            ->where('filters.type', 'anime')
            ->where('shelves.pending.total', 2)
            ->has('shelves.pending.items', 2)
            ->where('shelves.completed.total', 1)
            ->has('shelves.completed.items', 1)
            ->where('shelves.in_progress.total', 0)
            ->has('shelves.in_progress.items', 0)
            ->where('shelves.dropped.total', 0)
            ->has('shelves.dropped.items', 0));

    $this->actingAs($user)->get('/multimedia?view=console&status=completed')
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('filters.status', 'completed')
            ->where('shelves.completed.total', 2)
            ->has('shelves.completed.items', 2)
            ->where('shelves.pending.total', 0)
            ->where('shelves.in_progress.total', 0)
            ->where('shelves.dropped.total', 0));
});

it('keeps the counts and the hero global while the shelves follow the filters', function () {
    $user = User::factory()->create();

    $hero = mediaPaginationEntry($user, [
        'title' => 'Reciente',
        'type' => MediaType::Movie,
        'status' => MediaStatus::InProgress,
    ]);

    mediaPaginationEntry($user, ['title' => 'Dune', 'type' => MediaType::Movie, 'status' => MediaStatus::Pending]);
    mediaPaginationEntry($user, ['title' => 'Frieren', 'type' => MediaType::Anime, 'status' => MediaStatus::Pending]);

    foreach (['grid', 'console'] as $view) {
        $this->actingAs($user)->get('/multimedia?view='.$view.'&type=anime&status=pending')
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->where('view', $view)
                ->where('counts.total', 3)
                ->where('counts.by_type.anime', 1)
                ->where('counts.by_type.movie', 2)
                ->where('counts.by_status.pending', 2)
                ->where('counts.by_status.in_progress', 1)
                ->where('hero.id', $hero->id)
                ->where('hero.title', 'Reciente')
                ->where('options.tags', []));
    }
});

it('falls back to the console when the view is unknown', function () {
    $user = User::factory()->create();

    mediaPaginationEntry($user, ['title' => 'Dune', 'status' => MediaStatus::Pending]);
    mediaPaginationEntry($user, ['title' => 'Frieren', 'status' => MediaStatus::InProgress]);

    foreach (['timeline', '', 'CONSOLE'] as $value) {
        $this->actingAs($user)->get('/multimedia?view='.$value)
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->where('view', 'console')
                ->has('entries', 0)
                ->where('shelves.pending.total', 1)
                ->where('shelves.in_progress.total', 1));
    }

    $this->actingAs($user)->get('/multimedia?view[]=grid')
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('view', 'console')
            ->has('entries', 0));
});

it('keeps the escaped search and the tag filter in both shapes', function () {
    $user = User::factory()->create();

    $tagged = mediaPaginationEntry($user, ['title' => 'Dune']);
    mediaPaginationEntry($user, ['title' => 'Arrival']);
    mediaPaginationEntry($user, ['title' => 'Annihilation']);

    app(MediaTagService::class)->sync($tagged, ['Ópera']);

    $opera = MediaTag::query()->where('user_id', $user->id)->sole();

    $this->actingAs($user)->get('/multimedia?view=grid&q=%25')
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->has('entries', 0)
            ->where('pagination.total', 0)
            ->where('filters.q', '%'));

    $this->actingAs($user)->get('/multimedia?view=console&q=%25')
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->has('entries', 0)
            ->where('filters.q', '%')
            ->where('shelves.pending.total', 0)
            ->where('shelves.in_progress.total', 0)
            ->where('shelves.completed.total', 0)
            ->where('shelves.dropped.total', 0));

    $this->actingAs($user)->get('/multimedia?view=grid&tag='.$opera->id)
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('filters.tag', $opera->id)
            ->has('entries', 1)
            ->where('entries.0.title', 'Dune')
            ->where('pagination.total', 1));

    $this->actingAs($user)->get('/multimedia?view=console&tag='.$opera->id)
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('filters.tag', $opera->id)
            ->where('shelves.pending.total', 1)
            ->where('shelves.pending.items.0.title', 'Dune')
            ->where('shelves.in_progress.total', 0));
});
