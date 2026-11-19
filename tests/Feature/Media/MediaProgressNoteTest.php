<?php

declare(strict_types=1);

use App\Media\Enums\MediaStatus;
use App\Media\Enums\MediaType;
use App\Models\MediaEntry;
use App\Models\MediaProgressNote;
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
function mediaNoteEntry(User $user, array $overrides = []): MediaEntry
{
    return MediaEntry::factory()->create(array_merge(['user_id' => $user->id], $overrides));
}

/**
 * An anime entry, the type the notes endpoints accept by default.
 *
 * @param  array<string, mixed>  $overrides
 */
function mediaNoteAnime(User $user, array $overrides = []): MediaEntry
{
    return mediaNoteEntry($user, array_merge([
        'type' => MediaType::Anime,
        'status' => MediaStatus::InProgress,
        'progress_total' => 12,
    ], $overrides));
}

it('stores a note for a single unit of an entry', function () {
    $user = User::factory()->create();
    $entry = mediaNoteAnime($user);

    $this->actingAs($user)
        ->post('/multimedia/'.$entry->id.'/notas', [
            'unit_index' => 3,
            'body' => 'El capítulo del reencuentro.',
        ])
        ->assertRedirect()
        ->assertSessionHasNoErrors()
        ->assertSessionHas('success', 'Nota guardada.');

    $note = MediaProgressNote::query()->sole();

    expect($note->media_entry_id)->toBe($entry->id)
        ->and($note->unit_index)->toBe(3)
        ->and($note->body)->toBe('El capítulo del reencuentro.')
        ->and($entry->notes()->count())->toBe(1);
});

it('updates the note of a unit instead of creating a second one', function () {
    $user = User::factory()->create();
    $entry = mediaNoteAnime($user);

    $this->actingAs($user)->post('/multimedia/'.$entry->id.'/notas', [
        'unit_index' => 3,
        'body' => 'Primera impresión.',
    ])->assertRedirect();

    $this->actingAs($user)->post('/multimedia/'.$entry->id.'/notas', [
        'unit_index' => 3,
        'body' => 'Segunda impresión.',
    ])->assertRedirect();

    $note = MediaProgressNote::query()->sole();

    expect($note->body)->toBe('Segunda impresión.')
        ->and($note->unit_index)->toBe(3)
        ->and($entry->notes()->count())->toBe(1);
});

it('keeps the notes of different units and entries apart', function () {
    $user = User::factory()->create();
    $first = mediaNoteAnime($user);
    $second = mediaNoteAnime($user);

    foreach ([1, 3] as $unit) {
        $this->actingAs($user)->post('/multimedia/'.$first->id.'/notas', [
            'unit_index' => $unit,
            'body' => 'Nota '.$unit,
        ])->assertRedirect();
    }

    // `(media_entry_id, unit_index)` is unique per entry, so the same unit of
    // another entry is a different row.
    $this->actingAs($user)->post('/multimedia/'.$second->id.'/notas', [
        'unit_index' => 1,
        'body' => 'Nota de la otra obra',
    ])->assertRedirect();

    expect(MediaProgressNote::query()->where('media_entry_id', $first->id)->pluck('unit_index')->all())
        ->toBe([1, 3])
        ->and(MediaProgressNote::query()->where('media_entry_id', $second->id)->pluck('unit_index')->all())
        ->toBe([1]);
});

it('deletes the note of a unit and leaves the rest', function () {
    $user = User::factory()->create();
    $entry = mediaNoteAnime($user);

    MediaProgressNote::factory()->create(['media_entry_id' => $entry->id, 'unit_index' => 1]);
    MediaProgressNote::factory()->create(['media_entry_id' => $entry->id, 'unit_index' => 5]);

    $this->actingAs($user)
        ->delete('/multimedia/'.$entry->id.'/notas/1')
        ->assertRedirect()
        ->assertSessionHas('success', 'Nota eliminada.');

    expect($entry->notes()->pluck('unit_index')->all())->toBe([5]);
});

it('does not fail when the deleted unit has no note', function () {
    $user = User::factory()->create();
    $entry = mediaNoteAnime($user);

    MediaProgressNote::factory()->create(['media_entry_id' => $entry->id, 'unit_index' => 2]);

    $this->actingAs($user)
        ->delete('/multimedia/'.$entry->id.'/notas/9')
        ->assertRedirect();

    expect($entry->notes()->pluck('unit_index')->all())->toBe([2]);
});

it('answers 404 when the unit of the delete route is not numeric', function () {
    $user = User::factory()->create();
    $entry = mediaNoteAnime($user);

    MediaProgressNote::factory()->create(['media_entry_id' => $entry->id, 'unit_index' => 2]);

    $this->actingAs($user)
        ->delete('/multimedia/'.$entry->id.'/notas/primero')
        ->assertNotFound();

    expect($entry->notes()->count())->toBe(1);
});

it('rejects an invalid body or unit index', function (array $payload, string $field) {
    $user = User::factory()->create();
    $entry = mediaNoteAnime($user);

    $this->actingAs($user)
        ->postJson('/multimedia/'.$entry->id.'/notas', $payload)
        ->assertStatus(422)
        ->assertJsonValidationErrors($field);

    expect(MediaProgressNote::query()->count())->toBe(0);
})->with([
    'empty body' => [['unit_index' => 1, 'body' => ''], 'body'],
    'blank body' => [['unit_index' => 1, 'body' => '   '], 'body'],
    'missing body' => [['unit_index' => 1], 'body'],
    'long body' => [['unit_index' => 1, 'body' => str_repeat('a', 2001)], 'body'],
    'missing unit' => [['body' => 'Nota'], 'unit_index'],
    'zero unit' => [['unit_index' => 0, 'body' => 'Nota'], 'unit_index'],
    'negative unit' => [['unit_index' => -1, 'body' => 'Nota'], 'unit_index'],
    'string unit' => [['unit_index' => 'uno', 'body' => 'Nota'], 'unit_index'],
]);

it('accepts a body of exactly two thousand characters', function () {
    $user = User::factory()->create();
    $entry = mediaNoteAnime($user);
    $body = str_repeat('a', 2000);

    $this->actingAs($user)->post('/multimedia/'.$entry->id.'/notas', [
        'unit_index' => 1,
        'body' => $body,
    ])->assertRedirect()->assertSessionHasNoErrors();

    expect(MediaProgressNote::query()->sole()->body)->toBe($body);
});

it('trims the body before storing it', function () {
    $user = User::factory()->create();
    $entry = mediaNoteAnime($user);

    $this->actingAs($user)->post('/multimedia/'.$entry->id.'/notas', [
        'unit_index' => 1,
        'body' => '  Con espacios  ',
    ])->assertRedirect()->assertSessionHasNoErrors();

    expect(MediaProgressNote::query()->sole()->body)->toBe('Con espacios');
});

it('allows a unit index beyond the stored total', function () {
    $user = User::factory()->create();
    $entry = mediaNoteAnime($user, ['progress_total' => 3]);

    $this->actingAs($user)->post('/multimedia/'.$entry->id.'/notas', [
        'unit_index' => 40,
        'body' => 'Leído por adelantado.',
    ])->assertRedirect()->assertSessionHasNoErrors();

    expect(MediaProgressNote::query()->sole()->unit_index)->toBe(40);
});

it('refuses notes for a type without per-unit progress', function (MediaType $type) {
    $user = User::factory()->create();
    $entry = mediaNoteEntry($user, ['type' => $type]);

    $this->actingAs($user)
        ->postJson('/multimedia/'.$entry->id.'/notas', [
            'unit_index' => 1,
            'body' => 'No debería guardarse.',
        ])
        ->assertStatus(422)
        ->assertJsonValidationErrors('unit_index')
        ->assertJsonPath(
            'errors.unit_index.0',
            'Las notas por unidad solo están disponibles para anime, manga y libros.',
        );

    expect(MediaProgressNote::query()->count())->toBe(0);
})->with([
    'movie' => MediaType::Movie,
    'album' => MediaType::Album,
    'game' => MediaType::Game,
]);

it('accepts notes for every type with unit progress', function (MediaType $type) {
    $user = User::factory()->create();
    $entry = mediaNoteEntry($user, ['type' => $type]);

    $this->actingAs($user)->post('/multimedia/'.$entry->id.'/notas', [
        'unit_index' => 2,
        'body' => 'Nota válida.',
    ])->assertRedirect()->assertSessionHasNoErrors();

    expect(MediaProgressNote::query()->sole()->unit_index)->toBe(2);
})->with([
    'anime' => MediaType::Anime,
    'manga' => MediaType::Manga,
    'book' => MediaType::Book,
]);

it('refuses to delete a note for a type without per-unit progress', function (MediaType $type) {
    $user = User::factory()->create();
    $entry = mediaNoteEntry($user, ['type' => $type]);

    MediaProgressNote::factory()->create(['media_entry_id' => $entry->id, 'unit_index' => 1]);

    $this->actingAs($user)
        ->deleteJson('/multimedia/'.$entry->id.'/notas/1')
        ->assertStatus(422)
        ->assertJsonValidationErrors('unit_index');

    expect(MediaProgressNote::query()->count())->toBe(1);
})->with([
    'movie' => MediaType::Movie,
    'album' => MediaType::Album,
    'game' => MediaType::Game,
]);

it('answers 404 for the entry of another user', function () {
    $owner = User::factory()->create();
    $intruder = User::factory()->create();
    $entry = mediaNoteAnime($owner);

    $note = MediaProgressNote::factory()->create([
        'media_entry_id' => $entry->id,
        'unit_index' => 4,
    ]);

    $this->actingAs($intruder)
        ->post('/multimedia/'.$entry->id.'/notas', ['unit_index' => 4, 'body' => 'Ajeno'])
        ->assertNotFound();

    $this->actingAs($intruder)
        ->delete('/multimedia/'.$entry->id.'/notas/4')
        ->assertNotFound();

    $note->refresh();

    expect($note->body)->not->toBe('Ajeno')
        ->and(MediaProgressNote::query()->count())->toBe(1);
});

it('redirects guests to the login page', function () {
    $entry = mediaNoteAnime(User::factory()->create());
    $note = MediaProgressNote::factory()->create([
        'media_entry_id' => $entry->id,
        'unit_index' => 1,
    ]);

    $this->post('/multimedia/'.$entry->id.'/notas', ['unit_index' => 1, 'body' => 'Anónimo'])
        ->assertRedirect('/login');

    $this->delete('/multimedia/'.$entry->id.'/notas/1')->assertRedirect('/login');

    expect($note->fresh())->not->toBeNull();
});

it('includes the notes in the detail payload ordered by unit', function () {
    $user = User::factory()->create();
    $entry = mediaNoteAnime($user);

    $later = MediaProgressNote::factory()->create([
        'media_entry_id' => $entry->id,
        'unit_index' => 8,
        'body' => 'Octavo.',
    ]);
    $earlier = MediaProgressNote::factory()->create([
        'media_entry_id' => $entry->id,
        'unit_index' => 2,
        'body' => 'Segundo.',
    ]);

    $this->actingAs($user)->getJson('/multimedia/'.$entry->id)
        ->assertOk()
        ->assertJsonCount(2, 'data.notes')
        ->assertJsonPath('data.notes.0', [
            'id' => $earlier->id,
            'unit_index' => 2,
            'body' => 'Segundo.',
            'updated_at' => $earlier->updated_at?->toIso8601String(),
        ])
        ->assertJsonPath('data.notes.1.id', $later->id)
        ->assertJsonPath('data.notes.1.unit_index', 8);
});

it('sends an empty notes list for an entry without notes', function () {
    $user = User::factory()->create();
    $entry = mediaNoteAnime($user);

    $this->actingAs($user)->getJson('/multimedia/'.$entry->id)
        ->assertOk()
        ->assertJsonPath('data.notes', []);
});

it('orders the notes relation and drops them with the entry', function () {
    $user = User::factory()->create();
    $entry = mediaNoteAnime($user);

    MediaProgressNote::factory()->create(['media_entry_id' => $entry->id, 'unit_index' => 9]);
    MediaProgressNote::factory()->create(['media_entry_id' => $entry->id, 'unit_index' => 3]);

    expect(MediaProgressNote::query()->where('media_entry_id', $entry->id)->pluck('unit_index')->all())
        ->toBe([3, 9])
        ->and($entry->notes->pluck('unit_index')->all())->toBe([3, 9]);

    $this->actingAs($user)->delete('/multimedia/'.$entry->id)->assertRedirect();

    expect(MediaProgressNote::query()->count())->toBe(0);
});
