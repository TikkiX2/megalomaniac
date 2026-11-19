<?php

declare(strict_types=1);

use App\Http\Resources\MediaEntryResource;
use App\Jobs\Media\CacheMediaCover;
use App\Models\MediaEntry;
use App\Models\User;
use GuzzleHttp\Handler\MockHandler;
use GuzzleHttp\HandlerStack;
use GuzzleHttp\Psr7\Response as GuzzleResponse;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;

uses(RefreshDatabase::class);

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

it('stores a valid remote cover on the local disk', function () {
    Storage::fake('local');
    Http::fake(['*' => Http::response('jpeg-bytes', 200, ['Content-Type' => 'image/jpeg'])]);

    $user = User::factory()->create();
    $entry = mediaCoverRemote(mediaCoverEntry($user), 'https://93.184.216.34/cover.jpg');

    CacheMediaCover::dispatchSync($entry);

    $path = 'media/covers/'.$entry->id.'.jpg';

    expect($entry->refresh()->cover_path)->toBe($path);

    Storage::disk('local')->assertExists($path);
    expect(Storage::disk('local')->get($path))->toBe('jpeg-bytes');
});

it('refuses a cover url pointing at a private host', function () {
    Storage::fake('local');
    Http::fake();

    $user = User::factory()->create();
    $entry = mediaCoverRemote(mediaCoverEntry($user), 'http://127.0.0.1/cover.jpg');

    CacheMediaCover::dispatchSync($entry);

    expect($entry->refresh()->cover_path)->toBeNull();

    Http::assertNothingSent();
    Storage::disk('local')->assertMissing('media/covers/'.$entry->id.'.jpg');
});

it('refuses a redirect that lands on a private host', function () {
    Storage::fake('local');

    $mock = new MockHandler([
        new GuzzleResponse(302, ['Location' => 'http://169.254.169.254/latest/meta-data']),
        new GuzzleResponse(200, ['Content-Type' => 'image/jpeg'], 'evil-bytes'),
    ]);
    Http::globalOptions(['handler' => HandlerStack::create($mock)]);

    $user = User::factory()->create();
    $entry = mediaCoverRemote(mediaCoverEntry($user), 'https://93.184.216.34/cover.jpg');

    CacheMediaCover::dispatchSync($entry);

    expect($entry->refresh()->cover_path)->toBeNull();

    Storage::disk('local')->assertMissing('media/covers/'.$entry->id.'.jpg');
});

it('refuses a response that is not an image', function () {
    Storage::fake('local');
    Http::fake(['*' => Http::response('<html>nope</html>', 200, ['Content-Type' => 'text/html'])]);

    $user = User::factory()->create();
    $entry = mediaCoverRemote(mediaCoverEntry($user), 'https://93.184.216.34/cover.jpg');

    CacheMediaCover::dispatchSync($entry);

    expect($entry->refresh()->cover_path)->toBeNull();

    Storage::disk('local')->assertMissing('media/covers/'.$entry->id.'.jpg');
});

it('refuses a cover larger than the configured maximum', function () {
    Storage::fake('local');

    $max = (int) config('media.cover_max_bytes');
    Http::fake(['*' => Http::response(str_repeat('a', $max + 1), 200, ['Content-Type' => 'image/jpeg'])]);

    $user = User::factory()->create();
    $entry = mediaCoverRemote(mediaCoverEntry($user), 'https://93.184.216.34/cover.jpg');

    CacheMediaCover::dispatchSync($entry);

    expect($entry->refresh()->cover_path)->toBeNull();

    Storage::disk('local')->assertMissing('media/covers/'.$entry->id.'.jpg');
});

it('keeps a successful download when a redirect stays public', function () {
    Storage::fake('local');

    $mock = new MockHandler([
        new GuzzleResponse(302, ['Location' => 'https://93.184.216.35/final.png']),
        new GuzzleResponse(200, ['Content-Type' => 'image/png'], 'png-bytes'),
    ]);
    Http::globalOptions(['handler' => HandlerStack::create($mock)]);

    $user = User::factory()->create();
    $entry = mediaCoverRemote(mediaCoverEntry($user), 'https://93.184.216.34/cover.jpg');

    CacheMediaCover::dispatchSync($entry);

    $path = 'media/covers/'.$entry->id.'.png';

    expect($entry->refresh()->cover_path)->toBe($path);

    Storage::disk('local')->assertExists($path);
});

it('removes the previous file when the cover extension changes', function () {
    Storage::fake('local');
    Http::fake(['*' => Http::response('webp-bytes', 200, ['Content-Type' => 'image/webp'])]);

    $user = User::factory()->create();
    $entry = mediaCoverEntry($user);
    $old = 'media/covers/'.$entry->id.'.jpg';

    Storage::disk('local')->put($old, 'old-bytes');
    mediaCoverLocal($entry, $old);
    mediaCoverRemote($entry, 'https://93.184.216.34/cover.jpg');

    CacheMediaCover::dispatchSync($entry);

    $new = 'media/covers/'.$entry->id.'.webp';

    expect($entry->refresh()->cover_path)->toBe($new);

    Storage::disk('local')->assertMissing($old);
    Storage::disk('local')->assertExists($new);
});

it('queues a cover download when a cover url is added on create', function () {
    Queue::fake();

    $user = User::factory()->create();
    $entry = mediaCoverEntry($user, ['cover_url' => 'https://93.184.216.34/cover.jpg']);

    Queue::assertPushed(CacheMediaCover::class, fn (CacheMediaCover $job): bool => $job->entry->is($entry));
});

it('queues a cover download when the cover url changes', function () {
    Queue::fake();

    $user = User::factory()->create();
    $entry = mediaCoverEntry($user);

    Queue::assertNotPushed(CacheMediaCover::class);

    $entry->update(['cover_url' => 'https://93.184.216.34/cover.jpg']);

    Queue::assertPushed(CacheMediaCover::class, fn (CacheMediaCover $job): bool => $job->entry->is($entry));
    expect($entry->refresh()->cover_path)->toBeNull();
});

it('does not queue a cover download when other fields change', function () {
    Queue::fake();

    $user = User::factory()->create();
    $entry = mediaCoverEntry($user, ['cover_url' => 'https://93.184.216.34/cover.jpg']);

    Queue::fake();

    $entry->update(['title' => 'Otra cosa']);

    Queue::assertNotPushed(CacheMediaCover::class);
});

it('does not re-dispatch when the job stores the local path', function () {
    Storage::fake('local');
    Http::fake(['*' => Http::response('jpeg-bytes', 200, ['Content-Type' => 'image/jpeg'])]);

    $user = User::factory()->create();
    $entry = mediaCoverRemote(mediaCoverEntry($user), 'https://93.184.216.34/cover.jpg');

    CacheMediaCover::dispatchSync($entry);

    expect($entry->refresh()->cover_path)->not->toBeNull();

    // Running the job again must persist the path without queueing another
    // download for the write it just performed.
    Queue::fake();
    (new CacheMediaCover($entry->refresh()))->handle();

    Queue::assertNotPushed(CacheMediaCover::class);
});

it('serves the cached cover with its mime and private cache header', function () {
    Storage::fake('local');

    $user = User::factory()->create();
    $entry = mediaCoverEntry($user, ['cover_url' => 'https://93.184.216.34/cover.png']);
    $path = 'media/covers/'.$entry->id.'.png';

    Storage::disk('local')->put($path, 'png-bytes');
    mediaCoverLocal($entry, $path);

    $response = $this->actingAs($user)->get(route('media.cover', $entry));

    $response->assertOk()
        ->assertHeader('Content-Type', 'image/png')
        ->assertHeader('Cache-Control', 'max-age=86400, private');

    expect($response->streamedContent())->toBe('png-bytes');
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

    Storage::disk('local')->put($path, 'jpeg-bytes');
    mediaCoverLocal($entry, $path);

    $this->actingAs($intruder)
        ->get(route('media.cover', $entry))
        ->assertNotFound();
});

it('removes the cached file when the entry is deleted', function () {
    Storage::fake('local');

    $user = User::factory()->create();
    $entry = mediaCoverEntry($user);
    $path = 'media/covers/'.$entry->id.'.jpg';

    Storage::disk('local')->put($path, 'jpeg-bytes');
    mediaCoverLocal($entry, $path);

    $entry->delete();

    Storage::disk('local')->assertMissing($path);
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
