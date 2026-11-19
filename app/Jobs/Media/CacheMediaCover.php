<?php

declare(strict_types=1);

namespace App\Jobs\Media;

use App\Inspiration\Support\UrlSafety;
use App\Models\MediaEntry;
use GuzzleHttp\TransferStats;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use RuntimeException;
use Throwable;

/**
 * Caches the remote poster of a library entry on the private local disk.
 *
 * A failure is deliberately non-fatal: `cover_path` stays as it was and the
 * frontend keeps rendering the remote `cover_url`. The save-time URL guard is
 * repeated here because the job fetches from the queue, and the effective URI
 * of the transfer is checked again so a redirect chain cannot land on a
 * private/reserved host.
 */
class CacheMediaCover implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 1;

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
            $effectiveUri = null;

            $response = Http::timeout((int) config('media.cover_timeout', 15))
                ->withOptions([
                    'allow_redirects' => ['max' => (int) config('media.cover_max_redirects', 3)],
                    'on_stats' => static function (TransferStats $stats) use (&$effectiveUri): void {
                        $effectiveUri = (string) $stats->getEffectiveUri();
                    },
                ])
                ->get($url);

            if (UrlSafety::redirectTargetIsPrivate($effectiveUri)) {
                throw new RuntimeException('Cover download redirect landed on a private host.');
            }

            if (! $response->successful()) {
                throw new RuntimeException("Cover download returned HTTP {$response->status()}.");
            }

            $extension = $this->extension($response->header('Content-Type'));
            $body = $response->body();
            $maxBytes = (int) config('media.cover_max_bytes', 5_242_880);
            $declaredLength = $response->header('Content-Length');

            if (is_numeric($declaredLength) && (int) $declaredLength > $maxBytes) {
                throw new RuntimeException('Cover download exceeds the maximum allowed size.');
            }

            if ($body === '' || strlen($body) > $maxBytes) {
                throw new RuntimeException('Cover download is empty or exceeds the maximum allowed size.');
            }

            $this->store($body, $extension);
        } catch (Throwable $exception) {
            Log::warning('Media cover download failed.', [
                'media_entry_id' => $this->entry->id,
                'url' => $url,
                'error' => $exception->getMessage(),
            ]);
        }
    }

    private function extension(?string $contentType): string
    {
        $mime = strtolower(trim(explode(';', (string) $contentType)[0]));

        return self::EXTENSIONS[$mime] ?? throw new RuntimeException("Cover download is not an accepted image ({$mime}).");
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
