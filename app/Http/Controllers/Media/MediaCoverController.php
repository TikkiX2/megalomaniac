<?php

declare(strict_types=1);

namespace App\Http\Controllers\Media;

use App\Http\Controllers\Controller;
use App\Inspiration\Support\UrlSafety;
use App\Models\MediaEntry;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

/**
 * Serves the locally cached poster of a library entry.
 *
 * The file lives on the private disk, so it is streamed from the controller
 * instead of a public URL. When the row points at a file that is no longer
 * there (a lost disk, a manual cleanup), the remote `cover_url` is the
 * fallback: the `<img>` keeps working instead of showing a broken poster.
 */
class MediaCoverController extends Controller
{
    public function __invoke(MediaEntry $mediaEntry): StreamedResponse|RedirectResponse
    {
        $path = $mediaEntry->cover_path;
        $remote = $mediaEntry->cover_url;

        if (is_string($path) && $path !== '') {
            try {
                $disk = Storage::disk((string) config('media.cover_disk', 'local'));

                if ($disk->exists($path)) {
                    return $disk->response($path, null, [
                        'Cache-Control' => 'private, max-age=86400',
                    ]);
                }
            } catch (Throwable) {
                // Fall through to the remote URL: an unreachable disk is not a
                // reason to break the poster.
            }
        }

        if (is_string($remote) && $remote !== '' && UrlSafety::hasHttpScheme($remote)) {
            return redirect()->away($remote);
        }

        abort(404);
    }
}
