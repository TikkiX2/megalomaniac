<?php

declare(strict_types=1);

namespace App\Services\Media;

use App\Media\Enums\MediaSource;
use App\Media\Enums\MediaStatus;
use App\Media\Enums\MediaType;
use App\Media\Enums\ProgressUnit;
use App\Models\MediaEntry;
use App\Models\User;

/**
 * Owns the write rules of a library entry so the controller stays a thin
 * transport layer and later actions (update, progress) share the same
 * defaults.
 */
class MediaEntryService
{
    /**
     * @param  array<string, mixed>  $data
     */
    public function create(User $user, array $data): MediaEntry
    {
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

        return $entry;
    }

    private function status(mixed $status): MediaStatus
    {
        if ($status instanceof MediaStatus) {
            return $status;
        }

        return $status === null ? MediaStatus::Pending : MediaStatus::from((string) $status);
    }
}
