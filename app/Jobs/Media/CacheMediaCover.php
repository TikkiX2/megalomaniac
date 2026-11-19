<?php

declare(strict_types=1);

namespace App\Jobs\Media;

use App\Inspiration\Support\UrlSafety;
use App\Models\MediaEntry;
use GuzzleHttp\Psr7\Uri;
use GuzzleHttp\Psr7\UriResolver;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Http\Client\Response;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Psr\Http\Message\ResponseInterface;
use RuntimeException;
use Throwable;

/**
 * Caches the remote poster of a library entry on the private local disk.
 *
 * A failure is deliberately non-fatal: `cover_path` stays as it was, so the
 * UI keeps serving the previous cached poster and only falls back to the
 * remote `cover_url` when the entry has no local file yet.
 *
 * Redirects are followed by hand instead of letting Guzzle do it, because an
 * automatic chain fetches the private hop *before* the SSRF guard can see the
 * effective URI (a private host could redirect back to a public one and pass a
 * post-hoc check). Every URL — the initial one and each `Location` — is
 * validated with {@see UrlSafety::isPublicHttpUrl()} before it is requested,
 * and the chain is capped at three hops.
 */
class CacheMediaCover implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 1;

    /**
     * The entry may be deleted while the download is queued: a missing model
     * then ends the job instead of marking it failed with a serialization
     * error.
     */
    public bool $deleteWhenMissingModels = true;

    /**
     * Accepted content types and the extension each one is stored with.
     *
     * @var array<string, string>
     */
    private const EXTENSIONS = [
        'image/jpeg' => 'jpg',
        'image/png' => 'png',
        'image/webp' => 'webp',
    ];

    /**
     * Accepted image types, validated both on the declared header and on the
     * sniffed bytes so an HTML/JSON error page can never become a poster.
     */
    private const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

    public function __construct(public MediaEntry $entry) {}

    public function handle(): void
    {
        $url = $this->entry->cover_url;

        if (! is_string($url) || $url === '' || ! UrlSafety::isPublicHttpUrl($url)) {
            Log::warning('Media cover download skipped: url is not a public http(s) address.', [
                'media_entry_id' => $this->entry->id,
            ]);

            return;
        }

        try {
            $response = $this->download($url);

            $extension = $this->extension($response->header('Content-Type'));
            $body = $this->body($response);
            $this->assertImage($body, $extension);
            $this->store($body, $extension);
        } catch (Throwable $exception) {
            Log::warning('Media cover download failed.', [
                'media_entry_id' => $this->entry->id,
                'url' => $url,
                'error' => $exception->getMessage(),
            ]);
        }
    }

    /**
     * Follow at most three redirects, validating each hop before fetching it.
     */
    private function download(string $url): Response
    {
        $maxRedirects = max(0, (int) config('media.cover_max_redirects', 3));
        $maxBytes = (int) config('media.cover_max_bytes', 5_242_880);
        $current = $url;

        for ($redirects = 0; ; $redirects++) {
            if (! UrlSafety::isPublicHttpUrl($current)) {
                throw new RuntimeException('Cover download url is not a public host.');
            }

            $response = Http::timeout((int) config('media.cover_timeout', 15))
                ->withOptions([
                    // Redirects stay under our control: an automatic chain
                    // would reach the private hop before the guard checks it.
                    'allow_redirects' => false,
                    'on_headers' => static function (ResponseInterface $response) use ($maxBytes): void {
                        $length = $response->getHeaderLine('Content-Length');

                        if (is_numeric($length) && (int) $length > $maxBytes) {
                            throw new RuntimeException('Cover download exceeds the maximum allowed size.');
                        }
                    },
                    'progress' => static function (int $downloadTotal, int $downloaded) use ($maxBytes): void {
                        if ($downloaded > $maxBytes) {
                            throw new RuntimeException('Cover download exceeds the maximum allowed size.');
                        }
                    },
                ])
                ->get($current);

            if (in_array($response->status(), [301, 302, 303, 307, 308], true)) {
                if ($redirects >= $maxRedirects) {
                    throw new RuntimeException('Cover download exceeded the maximum number of redirects.');
                }

                $location = $response->header('Location');

                if (! is_string($location) || $location === '') {
                    throw new RuntimeException('Cover redirect is missing a Location header.');
                }

                $current = (string) UriResolver::resolve(new Uri($current), new Uri($location));

                continue;
            }

            // A complete response must be 2xx: a 304 (not a redirect here) or
            // a 404/500 that still carries image headers and an image body must
            // never become the poster.
            if (! $response->successful()) {
                throw new RuntimeException("Cover download returned HTTP {$response->status()}.");
            }

            return $response;
        }
    }

    private function extension(?string $contentType): string
    {
        $mime = strtolower(trim(explode(';', (string) $contentType)[0]));

        return self::EXTENSIONS[$mime] ?? throw new RuntimeException("Cover download is not an accepted image ({$mime}).");
    }

    /**
     * Apply the size cap to the downloaded body as well.
     *
     * The transfer callbacks abort oversized transfers, but they do not run
     * for every HTTP transport (the test fake, for instance); the declared and
     * actual sizes are therefore checked again before writing.
     */
    private function body(Response $response): string
    {
        $maxBytes = (int) config('media.cover_max_bytes', 5_242_880);
        $declaredLength = $response->header('Content-Length');

        if (is_numeric($declaredLength) && (int) $declaredLength > $maxBytes) {
            throw new RuntimeException('Cover download exceeds the maximum allowed size.');
        }

        $body = $response->body();

        if ($body === '' || strlen($body) > $maxBytes) {
            throw new RuntimeException('Cover download is empty or exceeds the maximum allowed size.');
        }

        return $body;
    }

    /**
     * Reject a body whose bytes do not match the declared image type: a JSON
     * error page served with an image header must never reach the poster.
     */
    private function assertImage(string $body, string $extension): void
    {
        $size = @getimagesizefromstring($body);

        if (! is_array($size) || ! isset($size['mime']) || ! in_array($size['mime'], self::IMAGE_TYPES, true)) {
            throw new RuntimeException('Cover download is not a valid image.');
        }

        if ($size['mime'] !== $this->mimeFor($extension)) {
            throw new RuntimeException('Cover download image type does not match the declared content type.');
        }
    }

    private function mimeFor(string $extension): string
    {
        return array_search($extension, self::EXTENSIONS, true) ?: throw new RuntimeException('Unknown cover extension.');
    }

    private function store(string $body, string $extension): void
    {
        $disk = Storage::disk((string) config('media.cover_disk', 'local'));
        $directory = trim((string) config('media.cover_directory', 'media/covers'), '/');
        $path = sprintf('%s/%d.%s', $directory, $this->entry->id, $extension);
        $previous = $this->entry->cover_path;

        if (! $disk->put($path, $body)) {
            throw new RuntimeException('Cover could not be written to the local disk.');
        }

        if (is_string($previous) && $previous !== '' && $previous !== $path) {
            $disk->delete($previous);
        }

        // `cover_path` is internal state: `saveQuietly()` keeps the observer
        // from dispatching a second download for the write it just made.
        $this->entry->cover_path = $path;
        $this->entry->saveQuietly();
    }
}
