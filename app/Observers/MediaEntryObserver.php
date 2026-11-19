<?php

declare(strict_types=1);

namespace App\Observers;

use App\Jobs\Media\CacheMediaCover;
use App\Models\MediaEntry;
use Illuminate\Support\Facades\Storage;
use Throwable;

/**
 * Keeps the local poster cache in sync with the entry.
 *
 * Only a changed `cover_url` (the remote source) starts a download. The
 * `cover_path` write performed by the job is quiet, so it never re-dispatches
 * itself. Deleting the entry removes the cached file with it.
 *
 * Creation and update are separate events because Eloquent does not populate
 * `getChanges()` for an insert, so `wasChanged()` is always false on `saved`
 * for a freshly created row.
 */
class MediaEntryObserver
{
    public function created(MediaEntry $entry): void
    {
        $this->cache($entry);
    }

    public function saved(MediaEntry $entry): void
    {
        if ($entry->wasChanged('cover_url')) {
            $this->cache($entry);
        }
    }

    public function deleted(MediaEntry $entry): void
    {
        $path = $entry->cover_path;

        if (! is_string($path) || $path === '') {
            return;
        }

        try {
            Storage::disk((string) config('media.cover_disk', 'local'))->delete($path);
        } catch (Throwable) {
            // A missing or unreachable disk must never block the deletion.
        }
    }

    /**
     * Queue the download of the current remote poster.
     *
     * Both the insert and the update paths funnel here so `cover_path` writes
     * (which are quiet) can never dispatch a second download.
     */
    private function cache(MediaEntry $entry): void
    {
        $url = $entry->cover_url;

        if (! is_string($url) || $url === '') {
            return;
        }

        CacheMediaCover::dispatch($entry);
    }
}
