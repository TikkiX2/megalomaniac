<?php

declare(strict_types=1);

use App\Http\Resources\MediaEntryResource;
use App\Jobs\Media\CacheMediaCover;
use App\Models\MediaEntry;
use App\Models\User;
use GuzzleHttp\Handler\MockHandler;
use GuzzleHttp\HandlerStack;
use GuzzleHttp\Middleware;
use GuzzleHttp\Psr7\Response as GuzzleResponse;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Tests\Support\MediaCoverFixtures;

uses(RefreshDatabase::class);

beforeEach(function (): void {
    // Creating an entry must never start a download in a test: the job is
    // driven explicitly through `handle()`.
    Queue::fake();
});

/**
 * @param  array<string, mixed>  $overrides
 */
function mediaCoverEntry(User $user, array $overrides = []): MediaEntry
{
    return MediaEntry::factory()->for($user)->create($overrides);
}

/**
 * Point the entry at a remote cover without waking the observer: the tests
 * that exercise the job dispatch it explicitly.
 */
function mediaCoverRemote(MediaEntry $entry, string $url): MediaEntry
{
    $entry->forceFill(['cover_url' => $url])->saveQuietly();

    return $entry;
}

/**
 * Store a local cover row without going through the job.
 */
function mediaCoverLocal(MediaEntry $entry, string $path): MediaEntry
{
    $entry->forceFill(['cover_path' => $path])->saveQuietly();

    return $entry;
}

function mediaCoverDownload(MediaEntry $entry): void
{
    (new CacheMediaCover($entry))->handle();
}

/**
 * Install a Guzzle mock that records every requested URI, so a test can prove
 * an unsafe hop was never fetched.
 *
 * @param  array<int, GuzzleResponse>  $responses
 * @param  array<int, string>  $requested
 */
function mediaCoverMock(array $responses, array &$requested): void
{
    $stack = HandlerStack::create(new MockHandler($responses));

    $stack->push(Middleware::mapRequest(function ($request) use (&$requested) {
        $requested[] = (string) $request->getUri();

        return $request;
    }));

    Http::globalOptions(['handler' => $stack]);
}

it('stores a valid remote cover on the local disk', function () {
    Storage::fake('local');
    Http::fake(['*' => Http::response(MediaCoverFixtures::png(), 200, ['Content-Type' => 'image/png'])]);

    $user = User::factory()->create();
    $entry = mediaCoverRemote(mediaCoverEntry($user), 'https://93.184.216.34/cover.png');

    mediaCoverDownload($entry);

    $path = 'media/covers/'.$entry->id.'.png';

    expect($entry->refresh()->cover_path)->toBe($path);

    Storage::disk('local')->assertExists($path);
    expect(Storage::disk('local')->get($path))->toBe(MediaCoverFixtures::png());
});

it('stores a jpeg cover with the jpg extension', function () {
    Storage::fake('local');
    Http::fake(['*' => Http::response(MediaCoverFixtures::jpeg(), 200, ['Content-Type' => 'image/jpeg'])]);

    $user = User::factory()->create();
    $entry = mediaCoverRemote(mediaCoverEntry($user), 'https://93.184.216.34/cover.jpg');

    mediaCoverDownload($entry);

    expect($entry->refresh()->cover_path)->toBe('media/covers/'.$entry->id.'.jpg');
});

it('refuses a cover url pointing at a private host', function () {
    Storage::fake('local');
    Http::fake();

    $user = User::factory()->create();
    $entry = mediaCoverRemote(mediaCoverEntry($user), 'http://127.0.0.1/cover.jpg');

    mediaCoverDownload($entry);

    expect($entry->refresh()->cover_path)->toBeNull();

    Http::assertNothingSent();
    Storage::disk('local')->assertMissing('media/covers/'.$entry->id.'.jpg');
});

it('never requests a redirect target that points at a private host', function () {
    Storage::fake('local');

    $requested = [];
    mediaCoverMock([
        new GuzzleResponse(302, ['Location' => 'http://169.254.169.254/latest/meta-data']),
        new GuzzleResponse(200, ['Content-Type' => 'image/png'], MediaCoverFixtures::png()),
    ], $requested);

    $user = User::factory()->create();
    $entry = mediaCoverRemote(mediaCoverEntry($user), 'https://93.184.216.34/cover.jpg');

    mediaCoverDownload($entry);

    expect($entry->refresh()->cover_path)->toBeNull()
        ->and($requested)->toBe(['https://93.184.216.34/cover.jpg']);

    Storage::disk('local')->assertMissing('media/covers/'.$entry->id.'.jpg');
});

it('stops after more than three redirects', function () {
    Storage::fake('local');

    $requested = [];
    mediaCoverMock([
        new GuzzleResponse(302, ['Location' => 'https://93.184.216.34/1.png']),
        new GuzzleResponse(302, ['Location' => 'https://93.184.216.34/2.png']),
        new GuzzleResponse(302, ['Location' => 'https://93.184.216.34/3.png']),
        new GuzzleResponse(302, ['Location' => 'https://93.184.216.34/4.png']),
        new GuzzleResponse(200, ['Content-Type' => 'image/png'], MediaCoverFixtures::png()),
    ], $requested);

    $user = User::factory()->create();
    $entry = mediaCoverRemote(mediaCoverEntry($user), 'https://93.184.216.34/cover.png');

    mediaCoverDownload($entry);

    expect($entry->refresh()->cover_path)->toBeNull()
        ->and($requested)->toHaveCount(4);

    Storage::disk('local')->assertMissing('media/covers/'.$entry->id.'.png');
});

it('resolves a relative redirect location against the current url', function () {
    Storage::fake('local');

    $requested = [];
    mediaCoverMock([
        new GuzzleResponse(302, ['Location' => '/final.png']),
        new GuzzleResponse(200, ['Content-Type' => 'image/png'], MediaCoverFixtures::png()),
    ], $requested);

    $user = User::factory()->create();
    $entry = mediaCoverRemote(mediaCoverEntry($user), 'https://93.184.216.34/covers/poster.png');

    mediaCoverDownload($entry);

    expect($entry->refresh()->cover_path)->toBe('media/covers/'.$entry->id.'.png')
        ->and($requested)->toBe([
            'https://93.184.216.34/covers/poster.png',
            'https://93.184.216.34/final.png',
        ]);
});

it('keeps a successful download when a redirect stays public', function () {
    Storage::fake('local');

    $requested = [];
    mediaCoverMock([
        new GuzzleResponse(302, ['Location' => 'https://93.184.216.35/final.png']),
        new GuzzleResponse(200, ['Content-Type' => 'image/png'], MediaCoverFixtures::png()),
    ], $requested);

    $user = User::factory()->create();
    $entry = mediaCoverRemote(mediaCoverEntry($user), 'https://93.184.216.34/cover.png');

    mediaCoverDownload($entry);

    $path = 'media/covers/'.$entry->id.'.png';

    expect($entry->refresh()->cover_path)->toBe($path)
        ->and($requested)->toHaveCount(2);

    Storage::disk('local')->assertExists($path);
});

it('refuses a response that is not an image', function () {
    Storage::fake('local');
    Http::fake(['*' => Http::response('<html>nope</html>', 200, ['Content-Type' => 'text/html'])]);

    $user = User::factory()->create();
    $entry = mediaCoverRemote(mediaCoverEntry($user), 'https://93.184.216.34/cover.png');

    mediaCoverDownload($entry);

    expect($entry->refresh()->cover_path)->toBeNull();

    Storage::disk('local')->assertMissing('media/covers/'.$entry->id.'.png');
});

it('refuses a 404 even when it carries image headers and an image body', function () {
    Storage::fake('local');
    Http::fake(['*' => Http::response(MediaCoverFixtures::png(), 404, ['Content-Type' => 'image/png'])]);

    $user = User::factory()->create();
    $entry = mediaCoverRemote(mediaCoverEntry($user), 'https://93.184.216.34/cover.png');

    mediaCoverDownload($entry);

    expect($entry->refresh()->cover_path)->toBeNull();

    Storage::disk('local')->assertMissing('media/covers/'.$entry->id.'.png');
});

it('refuses a 304 instead of treating it as a redirect', function () {
    Storage::fake('local');
    Http::fake(['*' => Http::response(MediaCoverFixtures::png(), 304, ['Content-Type' => 'image/png'])]);

    $user = User::factory()->create();
    $entry = mediaCoverRemote(mediaCoverEntry($user), 'https://93.184.216.34/cover.png');

    mediaCoverDownload($entry);

    expect($entry->refresh()->cover_path)->toBeNull();

    Storage::disk('local')->assertMissing('media/covers/'.$entry->id.'.png');
});

it('refuses image bytes that do not match the declared type', function () {
    Storage::fake('local');
    Http::fake(['*' => Http::response(MediaCoverFixtures::png(), 200, ['Content-Type' => 'image/jpeg'])]);

    $user = User::factory()->create();
    $entry = mediaCoverRemote(mediaCoverEntry($user), 'https://93.184.216.34/cover.jpg');

    mediaCoverDownload($entry);

    expect($entry->refresh()->cover_path)->toBeNull();

    Storage::disk('local')->assertMissing('media/covers/'.$entry->id.'.jpg');
});

it('refuses a cover larger than the configured maximum', function () {
    Storage::fake('local');

    $max = (int) config('media.cover_max_bytes');
    Http::fake(['*' => Http::response(MediaCoverFixtures::png().str_repeat('a', $max), 200, ['Content-Type' => 'image/png'])]);

    $user = User::factory()->create();
    $entry = mediaCoverRemote(mediaCoverEntry($user), 'https://93.184.216.34/cover.png');

    mediaCoverDownload($entry);

    expect($entry->refresh()->cover_path)->toBeNull();

    Storage::disk('local')->assertMissing('media/covers/'.$entry->id.'.png');
});

it('refuses a cover whose declared length exceeds the maximum', function () {
    Storage::fake('local');

    $max = (int) config('media.cover_max_bytes');
    Http::fake(['*' => Http::response(MediaCoverFixtures::png(), 200, [
        'Content-Type' => 'image/png',
        'Content-Length' => (string) ($max + 1),
    ])]);

    $user = User::factory()->create();
    $entry = mediaCoverRemote(mediaCoverEntry($user), 'https://93.184.216.34/cover.png');

    mediaCoverDownload($entry);

    expect($entry->refresh()->cover_path)->toBeNull();

    Storage::disk('local')->assertMissing('media/covers/'.$entry->id.'.png');
});

it('removes the previous file when the cover extension changes', function () {
    Storage::fake('local');
    Http::fake(['*' => Http::response(MediaCoverFixtures::webp(), 200, ['Content-Type' => 'image/webp'])]);

    $user = User::factory()->create();
    $entry = mediaCoverEntry($user);
    $old = 'media/covers/'.$entry->id.'.jpg';

    Storage::disk('local')->put($old, MediaCoverFixtures::jpeg());
    mediaCoverLocal($entry, $old);
    mediaCoverRemote($entry, 'https://93.184.216.34/cover.jpg');

    mediaCoverDownload($entry);

    $new = 'media/covers/'.$entry->id.'.webp';

    expect($entry->refresh()->cover_path)->toBe($new);

    Storage::disk('local')->assertMissing($old);
    Storage::disk('local')->assertExists($new);
});

it('keeps the previous cached cover when a new download fails', function () {
    Storage::fake('local');
    Http::fake(['*' => Http::response('<html>nope</html>', 200, ['Content-Type' => 'text/html'])]);

    $user = User::factory()->create();
    $entry = mediaCoverEntry($user);
    $previous = 'media/covers/'.$entry->id.'.jpg';

    Storage::disk('local')->put($previous, MediaCoverFixtures::jpeg());
    mediaCoverLocal($entry, $previous);
    mediaCoverRemote($entry, 'https://93.184.216.34/cover.jpg');

    mediaCoverDownload($entry);

    expect($entry->refresh()->cover_path)->toBe($previous);

    Storage::disk('local')->assertExists($previous);

    // The summary and the route keep serving the cached poster: the remote URL
    // is only a fallback when the entry has no local file.
    expect(MediaEntryResource::summary($entry)['cover_url'])->toBe(route('media.cover', $entry));

    $this->actingAs($user)->get(route('media.cover', $entry))
        ->assertOk()
        ->assertHeader('Content-Type', 'image/jpeg');
});

it('queues a cover download when a cover url is added on create', function () {
    $user = User::factory()->create();
    $entry = mediaCoverEntry($user, ['cover_url' => 'https://93.184.216.34/cover.jpg']);

    Queue::assertPushed(CacheMediaCover::class, 1);
    Queue::assertPushed(
        CacheMediaCover::class,
        fn (CacheMediaCover $job): bool => $job->entry->is($entry) && $job->afterCommit === true,
    );
});

it('queues a cover download when the cover url changes', function () {
    $user = User::factory()->create();
    $entry = mediaCoverEntry($user);

    Queue::assertNotPushed(CacheMediaCover::class);

    $entry->update(['cover_url' => 'https://93.184.216.34/cover.jpg']);

    Queue::assertPushed(CacheMediaCover::class, 1);
    expect($entry->refresh()->cover_path)->toBeNull();
});

it('does not queue a cover download when other fields change', function () {
    $user = User::factory()->create();
    $entry = mediaCoverEntry($user, ['cover_url' => 'https://93.184.216.34/cover.jpg']);

    Queue::fake();

    $entry->update(['title' => 'Otra cosa']);

    Queue::assertNotPushed(CacheMediaCover::class);
});

it('does not re-dispatch when the job stores the local path', function () {
    Storage::fake('local');
    Http::fake(['*' => Http::response(MediaCoverFixtures::png(), 200, ['Content-Type' => 'image/png'])]);

    $user = User::factory()->create();
    $entry = mediaCoverRemote(mediaCoverEntry($user), 'https://93.184.216.34/cover.png');

    mediaCoverDownload($entry);
    mediaCoverDownload($entry->refresh());

    expect($entry->refresh()->cover_path)->not->toBeNull();

    Queue::assertNotPushed(CacheMediaCover::class);
});

it('serves the cached cover with its mime and private cache header', function () {
    Storage::fake('local');

    $user = User::factory()->create();
    $entry = mediaCoverEntry($user, ['cover_url' => 'https://93.184.216.34/cover.png']);
    $path = 'media/covers/'.$entry->id.'.png';

    Storage::disk('local')->put($path, MediaCoverFixtures::png());
    mediaCoverLocal($entry, $path);

    $response = $this->actingAs($user)->get(route('media.cover', $entry));

    $response->assertOk()
        ->assertHeader('Content-Type', 'image/png')
        ->assertHeader('Cache-Control', 'max-age=86400, private');

    expect($response->streamedContent())->toBe(MediaCoverFixtures::png());
});

it('redirects to the remote cover when the local file is missing', function () {
    Storage::fake('local');

    $user = User::factory()->create();
    $entry = mediaCoverEntry($user, ['cover_url' => 'https://93.184.216.34/cover.jpg']);
    mediaCoverLocal($entry, 'media/covers/'.$entry->id.'.jpg');

    $this->actingAs($user)
        ->get(route('media.cover', $entry))
        ->assertRedirect('https://93.184.216.34/cover.jpg');
});

it('answers 404 when neither the local nor the remote cover exists', function () {
    Storage::fake('local');

    $user = User::factory()->create();
    $entry = mediaCoverEntry($user, ['cover_path' => null, 'cover_url' => null]);

    $this->actingAs($user)
        ->get(route('media.cover', $entry))
        ->assertNotFound();
});

it('hides the cover of another user behind a 404', function () {
    Storage::fake('local');

    $owner = User::factory()->create();
    $intruder = User::factory()->create();
    $entry = mediaCoverEntry($owner);
    $path = 'media/covers/'.$entry->id.'.jpg';

    Storage::disk('local')->put($path, MediaCoverFixtures::jpeg());
    mediaCoverLocal($entry, $path);

    $this->actingAs($intruder)
        ->get(route('media.cover', $entry))
        ->assertNotFound();
});

it('redirects guests to the login page', function () {
    Storage::fake('local');

    $user = User::factory()->create();
    $entry = mediaCoverEntry($user);
    $path = 'media/covers/'.$entry->id.'.jpg';

    Storage::disk('local')->put($path, MediaCoverFixtures::jpeg());
    mediaCoverLocal($entry, $path);

    $this->get(route('media.cover', $entry))
        ->assertRedirect(route('login'));
});

it('removes the cached file when the entry is deleted', function () {
    Storage::fake('local');

    $user = User::factory()->create();
    $entry = mediaCoverEntry($user);
    $path = 'media/covers/'.$entry->id.'.jpg';

    Storage::disk('local')->put($path, MediaCoverFixtures::jpeg());
    mediaCoverLocal($entry, $path);

    $entry->delete();

    Storage::disk('local')->assertMissing($path);
});

it('marks its failed job for deletion when the entry is gone', function () {
    $user = User::factory()->create();
    $entry = mediaCoverEntry($user);
    $job = new CacheMediaCover($entry);
    $payload = serialize($job);

    $entry->delete();

    // The worker restores the model while unserializing and consults this flag
    // when the row is already gone: without it, deleting an entry whose poster
    // is still queued leaves a failed job behind.
    expect((new ReflectionClass($job))->getDefaultProperties()['deleteWhenMissingModels'] ?? false)
        ->toBeTrue();

    expect(fn () => unserialize($payload))->toThrow(ModelNotFoundException::class);
});

it('deletes an entry whose cached file is already gone', function () {
    Storage::fake('local');

    $user = User::factory()->create();
    $entry = mediaCoverEntry($user);
    mediaCoverLocal($entry, 'media/covers/'.$entry->id.'.jpg');

    $entry->delete();

    expect(MediaEntry::find($entry->id))->toBeNull();
});

it('clears the cached cover when the remote cover url is removed', function () {
    Storage::fake('local');

    $user = User::factory()->create();
    $entry = mediaCoverEntry($user);
    $path = 'media/covers/'.$entry->id.'.jpg';

    Storage::disk('local')->put($path, MediaCoverFixtures::jpeg());
    mediaCoverLocal($entry, $path);
    mediaCoverRemote($entry, 'https://93.184.216.34/cover.jpg');

    Queue::fake();

    $this->actingAs($user)
        ->patch(route('media.update', $entry), ['cover_url' => null])
        ->assertRedirect();

    $entry->refresh();

    expect($entry->cover_url)->toBeNull()
        ->and($entry->cover_path)->toBeNull();

    Storage::disk('local')->assertMissing($path);

    expect(MediaEntryResource::summary($entry)['cover_url'])->toBeNull();

    Queue::assertNotPushed(CacheMediaCover::class);
});

it('keeps the cached file when the update that clears the cover rolls back', function () {
    Storage::fake('local');

    $user = User::factory()->create();
    $entry = mediaCoverEntry($user);
    $path = 'media/covers/'.$entry->id.'.jpg';

    Storage::disk('local')->put($path, MediaCoverFixtures::jpeg());
    mediaCoverLocal($entry, $path);
    mediaCoverRemote($entry, 'https://93.184.216.34/cover.jpg');

    try {
        DB::transaction(function () use ($entry): void {
            $entry->update(['cover_url' => null]);

            throw new RuntimeException('forced rollback');
        });
    } catch (RuntimeException) {
        // Expected: the transaction is rolled back below.
    }

    $entry->refresh();

    expect($entry->cover_url)->toBe('https://93.184.216.34/cover.jpg')
        ->and($entry->cover_path)->toBe($path);

    Storage::disk('local')->assertExists($path);
});

it('returns the local route from the resource when a cover is cached', function () {
    $user = User::factory()->create();
    $entry = mediaCoverEntry($user, ['cover_url' => 'https://93.184.216.34/cover.jpg']);

    expect(MediaEntryResource::summary($entry)['cover_url'])
        ->toBe('https://93.184.216.34/cover.jpg');

    mediaCoverLocal($entry, 'media/covers/'.$entry->id.'.jpg');

    expect(MediaEntryResource::summary($entry->refresh())['cover_url'])
        ->toBe(route('media.cover', $entry));
});

it('does not mass assign or expose the internal cover path', function () {
    $user = User::factory()->create();
    $entry = mediaCoverEntry($user, ['cover_url' => 'https://93.184.216.34/cover.jpg']);

    $entry->fill(['cover_path' => 'media/covers/evil.jpg']);

    expect($entry->cover_path)->toBeNull()
        ->and(MediaEntryResource::summary($entry))
        ->not->toHaveKey('cover_path');
});
