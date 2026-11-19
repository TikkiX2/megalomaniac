<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Media\Enums\MediaSource;
use App\Models\MediaEntry;
use App\Models\MediaProgressNote;
use App\Models\MediaSession;
use App\Models\MediaTag;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Library entry payload.
 *
 * The index props and the detail endpoint share the same summary block; the
 * detail response only adds the heavy fields (full review, synopsis, metadata).
 */
class MediaEntryResource extends JsonResource
{
    /**
     * The list shape consumed by every library view.
     *
     * @return array<string, mixed>
     */
    public static function summary(MediaEntry $entry): array
    {
        return [
            'id' => $entry->id,
            'type' => $entry->type->value,
            'type_label' => $entry->type->label(),
            'title' => $entry->title,
            'year' => $entry->year,
            'creator' => $entry->creator,
            'cover_url' => self::coverUrl($entry),
            'status' => $entry->status->value,
            'status_label' => $entry->status->label(),
            'rating' => $entry->rating === null ? null : (float) $entry->rating,
            'progress_current' => $entry->progress_current,
            'progress_total' => $entry->progress_total,
            'progress_unit' => $entry->progress_unit?->value,
            'unit_label' => $entry->progress_unit?->label(),
            'progress_percent' => $entry->progressPercent(),
            'favorite' => $entry->favorite,
            'tags' => self::tags($entry),
            'session_count' => $entry->sessionCount(),
            'review_excerpt' => $entry->reviewExcerpt(),
            'external_source' => $entry->external_source->value,
            'external_source_label' => $entry->external_source->label(),
            'updated_at' => $entry->updated_at?->toIso8601String(),
        ];
    }

    /**
     * The list shape of a whole page or shelf.
     *
     * @param  iterable<int, MediaEntry>  $entries
     * @return array<int, array<string, mixed>>
     */
    public static function summaries(iterable $entries): array
    {
        $summaries = [];

        foreach ($entries as $entry) {
            $summaries[] = self::summary($entry);
        }

        return $summaries;
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        /** @var MediaEntry $entry */
        $entry = $this->resource;

        return [
            ...self::summary($entry),
            'tag_ids' => array_column(self::tags($entry), 'id'),
            'review' => $entry->review,
            'original_title' => $entry->original_title,
            'synopsis' => $entry->synopsis,
            'genres' => $entry->genres,
            'metadata' => $entry->metadata,
            'external_id' => $entry->external_id,
            'external_url' => self::externalUrl($entry),
            'started_at' => $entry->started_at?->toDateString(),
            'finished_at' => $entry->finished_at?->toDateString(),
            'created_at' => $entry->created_at?->toIso8601String(),
            'sessions' => $entry->sessions
                ->map(static fn (MediaSession $session): array => [
                    'id' => $session->id,
                    'started_at' => $session->started_at?->toDateString(),
                    'finished_at' => $session->finished_at?->toDateString(),
                    'rating' => $session->rating === null ? null : (float) $session->rating,
                    'review_text' => $session->review_text,
                    'progress_total' => $session->progress_total,
                    'unit_label' => $session->progress_unit?->label(),
                    'created_at' => $session->created_at?->toIso8601String(),
                ])
                ->all(),
            'notes' => self::notes($entry),
        ];
    }

    /**
     * Poster URL for the library views.
     *
     * A cached file is served through the controller route (the disk is
     * private, so there is no public URL); otherwise the remote source URL is
     * used. The route itself falls back to the remote URL when the file has
     * disappeared, so the row never produces a broken poster.
     */
    private static function coverUrl(MediaEntry $entry): ?string
    {
        if (is_string($entry->cover_path) && $entry->cover_path !== '') {
            return route('media.cover', $entry);
        }

        return $entry->cover_url;
    }

    /**
     * Per-unit notes of the detail sheet, in unit order.
     *
     * The detail query eager-loads the relation; `loadMissing` covers a
     * standalone model with a single query.
     *
     * @return array<int, array{id: int, unit_index: int, body: string, updated_at: string|null}>
     */
    private static function notes(MediaEntry $entry): array
    {
        $entry->loadMissing('notes');

        return $entry->notes
            ->map(static fn (MediaProgressNote $note): array => [
                'id' => (int) $note->id,
                'unit_index' => (int) $note->unit_index,
                'body' => $note->body,
                'updated_at' => $note->updated_at?->toIso8601String(),
            ])
            ->values()
            ->all();
    }

    /**
     * Tag payload shared by the summary and the detail sheet.
     *
     * The list queries eager-load the relation; `loadMissing` covers a
     * standalone model in a single query, and the detail reuses the payload
     * already loaded by `summary()`.
     *
     * @return array<int, array{id: int, name: string}>
     */
    private static function tags(MediaEntry $entry): array
    {
        $entry->loadMissing('tags');

        /** @var Collection<int, MediaTag> $tags */
        $tags = $entry->tags;

        return $tags
            ->map(static fn (MediaTag $tag): array => [
                'id' => (int) $tag->id,
                'name' => $tag->name,
            ])
            ->values()
            ->all();
    }

    /**
     * IGDB has no per-row URL column, so the slug stored in metadata is the
     * only stable target; every other source derives it from the external id.
     */
    private static function externalUrl(MediaEntry $entry): ?string
    {
        if ($entry->external_source === MediaSource::Igdb) {
            $slug = $entry->metadata['slug'] ?? null;

            return is_string($slug) && $slug !== '' ? 'https://www.igdb.com/games/'.$slug : null;
        }

        return $entry->external_source->externalUrl($entry->type, $entry->external_id);
    }
}
