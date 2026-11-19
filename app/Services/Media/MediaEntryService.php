<?php

declare(strict_types=1);

namespace App\Services\Media;

use App\Media\Enums\MediaSource;
use App\Media\Enums\MediaStatus;
use App\Media\Enums\MediaType;
use App\Media\Enums\ProgressUnit;
use App\Models\MediaEntry;
use App\Models\MediaSession;
use App\Models\User;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Owns the write rules of a library entry so the controller stays a thin
 * transport layer and later actions (update, progress) share the same
 * defaults.
 */
class MediaEntryService
{
    public function __construct(private readonly MediaTagService $tags) {}

    /**
     * @param  array<string, mixed>  $data
     */
    public function create(User $user, array $data): MediaEntry
    {
        $hasTags = array_key_exists('tags', $data);
        $tags = $data['tags'] ?? null;
        // `tags` is a relation, not a column: it is synced after the save and
        // must never reach the mass-assignment fill.
        unset($data['tags']);

        // The entry and its tags are one write: a tag that cannot be created
        // must not leave a half-saved row in the library.
        return DB::transaction(function () use ($user, $data, $hasTags, $tags): MediaEntry {
            $type = $data['type'] instanceof MediaType
                ? $data['type']
                : MediaType::from((string) $data['type']);
            $source = $data['external_source'] instanceof MediaSource
                ? $data['external_source']
                : MediaSource::from((string) $data['external_source']);
            $status = $this->status($data['status'] ?? null);
            $unit = $data['progress_unit'] ?? null;

            $total = isset($data['progress_total'])
                ? (int) $data['progress_total']
                : ($type === MediaType::Movie ? 1 : null);
            $current = (int) ($data['progress_current'] ?? 0);

            if ($total !== null) {
                $current = max(0, min($current, $total));
            }

            $entry = new MediaEntry;
            $entry->fill([
                'type' => $type,
                'external_source' => $source,
                'external_id' => $data['external_id'] ?? null,
                'title' => $data['title'],
                'original_title' => $data['original_title'] ?? null,
                'year' => $data['year'] ?? null,
                'creator' => $data['creator'] ?? null,
                'synopsis' => $data['synopsis'] ?? null,
                'cover_url' => $data['cover_url'] ?? null,
                'genres' => $data['genres'] ?? null,
                'metadata' => $data['metadata'] ?? null,
                'status' => $status,
                'rating' => $data['rating'] ?? null,
                'review' => $data['review'] ?? null,
                'favorite' => (bool) ($data['favorite'] ?? false),
                'progress_current' => $current,
                'progress_total' => $total,
                'progress_unit' => $unit instanceof ProgressUnit
                    ? $unit
                    : ($unit === null ? $type->progressUnit() : ProgressUnit::from((string) $unit)),
                'started_at' => $status === MediaStatus::InProgress ? today() : null,
                'finished_at' => $status === MediaStatus::Completed ? today() : null,
            ]);
            $entry->user()->associate($user);
            $entry->save();

            if ($hasTags) {
                $this->tags->sync($entry, is_array($tags) ? $tags : []);
            }

            return $entry;
        });
    }

    /**
     * Applies a partial edit.
     *
     * Identity fields are not part of the validated payload, so only the
     * present keys are copied. Derived dates follow the requested status and
     * progress is re-clamped when the total shrinks below the current value.
     *
     * @param  array<string, mixed>  $data
     */
    public function update(MediaEntry $entry, array $data): MediaEntry
    {
        $hasTags = array_key_exists('tags', $data);
        $tags = $data['tags'] ?? null;
        unset($data['tags']);

        // Same atomic write as create: a failed tag sync must roll the edited
        // row back instead of leaving a half-applied payload.
        return DB::transaction(function () use ($entry, $data, $hasTags, $tags): MediaEntry {
            $entry->fill(Arr::only($data, [
                'title', 'original_title', 'year', 'creator', 'synopsis', 'cover_url',
                'genres', 'rating', 'review', 'favorite',
            ]));

            if (array_key_exists('progress_unit', $data)) {
                $unit = $data['progress_unit'];
                $entry->progress_unit = $unit instanceof ProgressUnit
                    ? $unit
                    : ProgressUnit::from((string) $unit);
            }

            if (array_key_exists('status', $data)) {
                $this->applyStatus($entry, $data['status']);
            }

            if (array_key_exists('progress_total', $data)) {
                $entry->progress_total = $data['progress_total'] === null ? null : (int) $data['progress_total'];
            }

            if (array_key_exists('progress_current', $data)) {
                $entry->progress_current = max(0, (int) $data['progress_current']);
            }

            if (array_key_exists('progress_total', $data) || array_key_exists('progress_current', $data)) {
                $entry->progress_current = $this->clampProgress($entry->progress_current, $entry->progress_total);
            }

            $entry->save();

            if ($hasTags) {
                $this->tags->sync($entry, is_array($tags) ? $tags : []);
            }

            return $entry;
        });
    }

    /**
     * Replaces the review document of an entry, and nothing else.
     *
     * The plain text and the excerpt are derived by the model hook on save, so
     * assigning a null document clears them without extra work here. Autosave
     * patches one field at a time: rating, status, progress and favorite are
     * never touched by this write.
     *
     * @param  array<mixed>|null  $review
     */
    public function updateReview(MediaEntry $entry, ?array $review): MediaEntry
    {
        $entry->review = $review;
        $entry->save();

        return $entry;
    }

    /**
     * Sets the current progress and derives the status from it.
     *
     * A null or zero total can never mean "finished": it only tracks a
     * position, so anything above zero stays in progress.
     */
    public function setProgress(MediaEntry $entry, int $current): MediaEntry
    {
        $total = $entry->progress_total;

        $entry->progress_current = $total !== null && $total > 0
            ? max(0, min($current, $total))
            : max(0, $current);

        if ($entry->progress_current === 0) {
            $entry->status = MediaStatus::Pending;
            $entry->started_at = null;
            $entry->finished_at = null;
        } elseif ($total !== null && $total > 0 && $entry->progress_current >= $total) {
            $entry->status = MediaStatus::Completed;
            $entry->started_at ??= today();
            $entry->finished_at ??= today();
        } else {
            $entry->status = MediaStatus::InProgress;
            $entry->started_at ??= today();
            $entry->finished_at = null;
        }

        $entry->save();

        return $entry;
    }

    /**
     * Freezes the finished cycle in a session and restarts the entry.
     *
     * Only a completed entry can be repeated. The total and the unit are kept
     * on the entry so the new cycle can advance without re-entering them, while
     * the rating and the review belong to the closed cycle and are cleared.
     *
     * The row is re-read with a write lock inside the transaction: two
     * overlapping requests would otherwise both see `completed` and snapshot
     * the same cycle twice. The locked instance is the one mutated and the one
     * the session points at.
     */
    public function repeat(MediaEntry $entry): MediaSession
    {
        return DB::transaction(function () use ($entry): MediaSession {
            $entry = MediaEntry::query()
                ->whereKey($entry->getKey())
                ->lockForUpdate()
                ->firstOrFail();

            if ($entry->status !== MediaStatus::Completed) {
                throw ValidationException::withMessages([
                    'status' => 'Solo se puede repetir una obra terminada.',
                ]);
            }

            $session = new MediaSession;
            $session->fill([
                'started_at' => $entry->started_at,
                'finished_at' => $entry->finished_at,
                'rating' => $entry->rating,
                'review' => $entry->review,
                'progress_total' => $entry->progress_total,
                'progress_unit' => $entry->progress_unit,
            ]);
            $session->mediaEntry()->associate($entry);
            $session->save();

            $entry->status = MediaStatus::InProgress;
            $entry->progress_current = 0;
            $entry->started_at = today();
            $entry->finished_at = null;
            $entry->rating = null;
            $entry->review = null;
            $entry->save();

            return $session;
        });
    }

    public function delete(MediaEntry $entry): void
    {
        $entry->delete();
    }

    private function applyStatus(MediaEntry $entry, mixed $status): void
    {
        $status = $status instanceof MediaStatus ? $status : MediaStatus::from((string) $status);
        $entry->status = $status;

        if ($status === MediaStatus::Completed) {
            $entry->finished_at ??= today();
        } elseif ($status === MediaStatus::Pending) {
            $entry->started_at = null;
            $entry->finished_at = null;
        } elseif ($status === MediaStatus::InProgress) {
            $entry->started_at ??= today();
            // A row that was completed and then resumed is not finished: a
            // stale finish date would also skew the counts and the hero.
            $entry->finished_at = null;
        } else {
            // Dropped keeps the start date: the user did watch/read part of it.
            $entry->finished_at = null;
        }
    }

    private function clampProgress(int $current, ?int $total): int
    {
        if ($total === null) {
            return max(0, $current);
        }

        return max(0, min($current, $total));
    }

    private function status(mixed $status): MediaStatus
    {
        if ($status instanceof MediaStatus) {
            return $status;
        }

        return $status === null ? MediaStatus::Pending : MediaStatus::from((string) $status);
    }
}
