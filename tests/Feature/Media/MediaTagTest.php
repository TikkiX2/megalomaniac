<?php

use App\Models\MediaEntry;
use App\Models\MediaTag;
use App\Models\User;
use App\Services\Media\MediaTagService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia;

uses(RefreshDatabase::class);

beforeEach(function (): void {
    $this->withoutVite();
});

/**
 * @param  array<string, mixed>  $overrides
 */
function mediaTagEntry(User $user, array $overrides = []): MediaEntry
{
    return MediaEntry::factory()->create(array_merge(['user_id' => $user->id], $overrides));
}

/**
 * The minimum payload the store endpoint accepts.
 *
 * @param  array<string, mixed>  $overrides
 * @return array<string, mixed>
 */
function mediaTagPayload(array $overrides = []): array
{
    return array_merge([
        'type' => 'movie',
        'external_source' => 'manual',
        'title' => 'Dune',
    ], $overrides);
}

/**
 * @return array<int, string>
 */
function mediaTagNames(MediaEntry $entry): array
{
    return $entry->tags()->orderBy('name')->pluck('name')->all();
}

it('normalizes, lowercases and dedupes the tags of a new entry', function () {
    $user = User::factory()->create();

    $this->actingAs($user)->post('/multimedia', mediaTagPayload([
        'tags' => ['  Ciencia   Ficción ', 'ciencia ficción', '', '   ', 'Ópera'],
    ]))->assertSessionHasNoErrors()->assertRedirect();

    $entry = MediaEntry::query()->sole();

    expect(mediaTagNames($entry))->toBe(['ciencia ficción', 'ópera'])
        ->and(MediaTag::query()->where('user_id', $user->id)->count())->toBe(2);
});

it('replaces the tags of an entry on update', function () {
    $user = User::factory()->create();
    $entry = mediaTagEntry($user);

    app(MediaTagService::class)->sync($entry, ['Uno', 'Dos']);

    $this->actingAs($user)
        ->patch('/multimedia/'.$entry->id, ['tags' => ['Dos', 'Tres']])
        ->assertRedirect();

    expect(mediaTagNames($entry))->toBe(['dos', 'tres']);
});

it('leaves the tags untouched when the update does not send them', function () {
    $user = User::factory()->create();
    $entry = mediaTagEntry($user);

    app(MediaTagService::class)->sync($entry, ['Uno']);

    $this->actingAs($user)
        ->patch('/multimedia/'.$entry->id, ['title' => 'Otro título'])
        ->assertRedirect();

    expect(mediaTagNames($entry))->toBe(['uno']);
});

it('reuses a tag across the entries of the user and keeps users apart', function () {
    $user = User::factory()->create();
    $other = User::factory()->create();
    $first = mediaTagEntry($user);
    $second = mediaTagEntry($user);
    $foreign = mediaTagEntry($other);
    $service = app(MediaTagService::class);

    $service->sync($first, ['Favorito']);
    $service->sync($second, ['favorito']);
    $service->sync($foreign, ['Favorito']);

    $tag = MediaTag::query()->where('user_id', $user->id)->sole();

    expect(MediaTag::query()->count())->toBe(2)
        ->and($first->tags()->pluck('media_tags.id')->all())->toBe([$tag->id])
        ->and($second->tags()->pluck('media_tags.id')->all())->toBe([$tag->id])
        ->and($foreign->tags()->pluck('media_tags.id')->all())
        ->not->toBe([$tag->id]);
});

it('caps the tags at twenty names of forty characters in the service', function () {
    $user = User::factory()->create();
    $entry = mediaTagEntry($user);
    $names = array_map(static fn (int $index): string => 'etiqueta '.$index, range(1, 25));

    app(MediaTagService::class)->sync($entry, [...$names, str_repeat('a', 60)]);

    $tags = MediaTag::query()->where('user_id', $user->id)->orderBy('name')->get();

    expect($tags)->toHaveCount(20)
        ->and($tags->pluck('name')->filter(
            static fn (string $name): bool => mb_strlen($name) > 40,
        ))->toBeEmpty();
});

it('rejects more than twenty tags and names over forty characters', function () {
    $user = User::factory()->create();
    $entry = mediaTagEntry($user);

    $tooMany = array_map(static fn (int $index): string => 'etiqueta '.$index, range(1, 21));

    $this->actingAs($user)->post('/multimedia', mediaTagPayload([
        'tags' => $tooMany,
    ]))->assertSessionHasErrors('tags');

    $this->actingAs($user)
        ->patch('/multimedia/'.$entry->id, ['tags' => [str_repeat('a', 41)]])
        ->assertSessionHasErrors('tags.0');

    expect(MediaEntry::query()->count())->toBe(1)
        ->and(MediaTag::query()->count())->toBe(0);
});

it('exposes the tags in the library summary and the detail payload', function () {
    $user = User::factory()->create();
    $entry = mediaTagEntry($user);

    app(MediaTagService::class)->sync($entry, ['Ciencia ficción', 'Ópera']);
    $tagIds = $entry->tags()->orderBy('name')->pluck('media_tags.id')->all();

    $this->actingAs($user)->get('/multimedia')
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('media/Index', false)
            ->has('entries', 1)
            ->where('entries.0.tags', [
                ['id' => $tagIds[0], 'name' => 'ciencia ficción'],
                ['id' => $tagIds[1], 'name' => 'ópera'],
            ]));

    $this->actingAs($user)->getJson('/multimedia/'.$entry->id)
        ->assertOk()
        ->assertJsonPath('data.tags', [
            ['id' => $tagIds[0], 'name' => 'ciencia ficción'],
            ['id' => $tagIds[1], 'name' => 'ópera'],
        ])
        ->assertJsonPath('data.tag_ids', $tagIds);
});

it('filters the library by tag and lists the options with global counts', function () {
    $user = User::factory()->create();
    $other = User::factory()->create();
    $tagged = mediaTagEntry($user, ['title' => 'Dune']);
    $both = mediaTagEntry($user, ['title' => 'Hades']);
    $plain = mediaTagEntry($user, ['title' => 'Frankenstein']);
    $foreign = mediaTagEntry($other, ['title' => 'Beloved']);
    $service = app(MediaTagService::class);

    $service->sync($tagged, ['Ópera']);
    $service->sync($both, ['ópera', 'Favorito']);
    $service->sync($foreign, ['Ópera']);

    $opera = MediaTag::query()->where('user_id', $user->id)->where('name', 'ópera')->sole();
    $favorite = MediaTag::query()->where('user_id', $user->id)->where('name', 'favorito')->sole();

    $this->actingAs($user)->get('/multimedia?tag='.$opera->id)
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('media/Index', false)
            ->has('entries', 2)
            ->where('filters.tag', $opera->id)
            ->where('entries', fn ($entries): bool => $entries->pluck('title')->sort()->values()->all() === ['Dune', 'Hades'])
            ->where('options.tags', [
                ['id' => $favorite->id, 'name' => 'favorito', 'count' => 1],
                ['id' => $opera->id, 'name' => 'ópera', 'count' => 2],
            ]));

    $this->actingAs($user)->get('/multimedia')
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('filters.tag', null)
            ->has('entries', 3)
            ->where('options.tags.0.name', 'favorito')
            ->where('options.tags.1.count', 2)
            ->where('entries', fn ($entries): bool => $entries->pluck('title')->sort()->values()->all() === ['Dune', 'Frankenstein', 'Hades']));

    expect($plain->tags()->count())->toBe(0);
});

it('ignores a tag that belongs to another user', function () {
    $user = User::factory()->create();
    $other = User::factory()->create();
    $entry = mediaTagEntry($user, ['title' => 'Dune']);
    $foreign = mediaTagEntry($other, ['title' => 'Beloved']);

    app(MediaTagService::class)->sync($entry, ['Dune']);
    app(MediaTagService::class)->sync($foreign, ['Favorito']);

    $foreignTag = MediaTag::query()->where('user_id', $other->id)->sole();

    $this->actingAs($user)->get('/multimedia?tag='.$foreignTag->id)
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('media/Index', false)
            ->has('entries', 0));

    app(MediaTagService::class)->sync($entry, ['Favorito']);

    expect($entry->tags()->pluck('media_tags.id')->all())
        ->not->toContain($foreignTag->id)
        ->and(MediaTag::query()->where('user_id', $user->id)->where('name', 'favorito')->count())->toBe(1);
});

it('requires authentication and hides the tags of a foreign entry', function () {
    $other = User::factory()->create();
    $entry = mediaTagEntry($other);

    app(MediaTagService::class)->sync($entry, ['Privado']);

    $this->get('/multimedia')->assertRedirect('/login');

    $this->actingAs(User::factory()->create())
        ->getJson('/multimedia/'.$entry->id)
        ->assertNotFound()
        ->assertJsonMissingPath('data.tags');
});
