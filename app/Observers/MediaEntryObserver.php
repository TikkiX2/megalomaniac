<?php

declare(strict_types=1);

namespace App\Observers;

use App\Jobs\Media\CacheMediaCover;
use App\Models\MediaEntry;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Throwable;

/**
 * Keeps the local poster cache in sync with the entry.
 *
 * Only a changed `cover_url` (the remote source) starts a download. The
 * `cover_path` write performed by the job is quiet, so it never re-dispatches
 * itself. Removing the remote URL also drops the cached file, and deleting the
 * entry removes it with the row.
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
        if (! $entry->wasChanged('cover_url')) {
            return;
        }

        $url = $entry->cover_url;

        if (! is_string($url) || $url === '') {
            $this->forget($entry);

            return;
        }

        $this->cache($entry);
    }

    public function deleted(MediaEntry $entry): void
    {
        $this->deleteAfterCommit($entry->cover_path);
    }

    /**
     * Queue the download of the current remote poster.
     *
     * Both the insert and the update paths funnel here so `cover_path` writes
     * (which are quiet) can never dispatch a second download. The dispatch
     * waits for the surrounding transaction to commit: a rolled-back entry
     * must never leave an orphan download behind.
     */
    private function cache(MediaEntry $entry): void
    {
        $url = $entry->cover_url;

        if (! is_string($url) || $url === '') {
            return;
        }

        CacheMediaCover::dispatch($entry)->afterCommit();
    }

    /**
     * Drop the cached file and clear the internal path when the remote URL is
     * removed, so the resource stops pointing at the local route immediately.
     *
     * The row change commits with the surrounding transaction; the file is
     * only removed afterwards, so a rollback cannot leave the entry without
     * its cover file.
     */
    private function forget(MediaEntry $entry): void
    {
        $path = $entry->cover_path;

        if ($entry->cover_path !== null) {
            $entry->cover_path = null;
            $entry->saveQuietly();
        }

        $this->deleteAfterCommit($path);
    }

    private function deleteAfterCommit(?string $path): void
    {
        if (! is_string($path) || $path === '') {
            return;
        }

        DB::afterCommit(function () use ($path): void {
            $this->deleteFile($path);
        });
    }

    private function deleteFile(?string $path): void
    {
        if (! is_string($path) || $path === '') {
            return;
        }

        try {
            Storage::disk((string) config('media.cover_disk', 'local'))->delete($path);
        } catch (Throwable) {
            // A missing or unreachable disk must never block the write/delete.
        }
    }
}
