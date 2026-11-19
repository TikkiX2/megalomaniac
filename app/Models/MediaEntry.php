<?php

declare(strict_types=1);

namespace App\Models;

use App\Media\Enums\MediaSource;
use App\Media\Enums\MediaStatus;
use App\Media\Enums\MediaType;
use App\Media\Enums\ProgressUnit;
use App\Media\Support\YooptaText;
use App\Observers\MediaEntryObserver;
use Illuminate\Database\Eloquent\Attributes\ObservedBy;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

#[ObservedBy([MediaEntryObserver::class])]
class MediaEntry extends Model
{
    use HasFactory;

    /**
     * `cover_path` is intentionally absent: the local cache path is internal
     * state written by the job, never by a request payload.
     */
    protected $fillable = [
        'user_id', 'type', 'title', 'original_title', 'year', 'creator',
        'synopsis', 'cover_url', 'genres', 'external_source', 'external_id',
        'metadata', 'status', 'rating', 'review', 'favorite',
        'progress_current', 'progress_total', 'progress_unit', 'started_at',
        'finished_at',
    ];

    protected function casts(): array
    {
        return [
            'type' => MediaType::class,
            'external_source' => MediaSource::class,
            'status' => MediaStatus::class,
            'progress_unit' => ProgressUnit::class,
            'genres' => 'array',
            'metadata' => 'array',
            'review' => 'array',
            'rating' => 'decimal:1',
            'favorite' => 'boolean',
            'year' => 'integer',
            'progress_current' => 'integer',
            'progress_total' => 'integer',
            'started_at' => 'date:Y-m-d',
            'finished_at' => 'date:Y-m-d',
        ];
    }

    protected static function booted(): void
    {
        static::saving(function (MediaEntry $entry): void {
            if ($entry->isDirty('review')) {
                $text = YooptaText::toText($entry->review);

                $entry->review_text = $text === '' ? null : $text;
            }
        });
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * Free-form labels owned by the same user as the entry.
     *
     * Ordered by name so every payload (index, detail, filters) lists them in
     * a stable order without sorting in PHP.
     */
    public function tags(): BelongsToMany
    {
        return $this->belongsToMany(MediaTag::class, 'media_entry_tag')
            ->withTimestamps()
            ->orderBy('media_tags.name');
    }

    /**
     * Finished cycles, newest first: the detail sheet lists every one of them,
     * most recent first.
     */
    public function sessions(): HasMany
    {
        return $this->hasMany(MediaSession::class)
            ->orderByDesc('created_at')
            ->orderByDesc('id');
    }

    /**
     * Per-unit notes, in the order the units are read or watched.
     */
    public function notes(): HasMany
    {
        return $this->hasMany(MediaProgressNote::class)
            ->orderBy('unit_index');
    }

    /**
     * Number of finished cycles of the entry.
     *
     * Prefers the eager-loaded count (`withCount`) and then the loaded
     * relation, so serializing the library never runs one query per row; only
     * a standalone model falls back to its own query.
     */
    public function sessionCount(): int
    {
        if ($this->sessions_count !== null) {
            return (int) $this->sessions_count;
        }

        if ($this->relationLoaded('sessions')) {
            return $this->sessions->count();
        }

        return $this->sessions()->count();
    }

    public function scopeForUser(Builder $query, User|int $user): Builder
    {
        return $query->where('user_id', $user instanceof User ? $user->getKey() : $user);
    }

    public function progressPercent(): int
    {
        $total = $this->progress_total;

        if ($total === null || $total === 0) {
            return 0;
        }

        return (int) min(100, round($this->progress_current / $total * 100));
    }

    public function reviewExcerpt(int $limit = 160): ?string
    {
        if ($this->review_text === null || $this->review_text === '') {
            return null;
        }

        return Str::limit($this->review_text, $limit);
    }
}
