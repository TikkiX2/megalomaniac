<?php

declare(strict_types=1);

namespace App\Models;

use App\Media\Enums\ProgressUnit;
use App\Media\Support\YooptaText;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Snapshot of a finished cycle of a library entry.
 *
 * A rewatch reads the same work again, so the previous run is frozen here
 * (dates, rating, review and total) before the entry restarts from scratch.
 */
class MediaSession extends Model
{
    use HasFactory;

    protected $fillable = [
        'media_entry_id', 'started_at', 'finished_at', 'rating', 'review',
        'progress_total', 'progress_unit',
    ];

    protected function casts(): array
    {
        return [
            'progress_unit' => ProgressUnit::class,
            'review' => 'array',
            'rating' => 'decimal:1',
            'progress_total' => 'integer',
            'started_at' => 'date:Y-m-d',
            'finished_at' => 'date:Y-m-d',
        ];
    }

    protected static function booted(): void
    {
        static::saving(function (MediaSession $session): void {
            if ($session->isDirty('review')) {
                $text = YooptaText::toText($session->review);

                $session->review_text = $text === '' ? null : $text;
            }
        });
    }

    public function mediaEntry(): BelongsTo
    {
        return $this->belongsTo(MediaEntry::class);
    }
}
