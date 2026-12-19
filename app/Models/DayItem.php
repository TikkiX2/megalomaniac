<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Validation\ValidationException;

class DayItem extends Model
{
    use HasFactory;

    public const ANCHORS = [
        'wake_up',
        'after_meal',
        'after_gym',
        'after_shower',
        'before_sleep',
        'no_anchor',
    ];

    public const KINDS = ['obligation', 'task', 'media'];

    public const STATES = ['pending', 'done', 'released'];

    protected $table = 'day_items';

    protected $fillable = [
        'day_id',
        'task_id',
        'rule_id',
        'after_item_id',
        'title',
        'kind',
        'anchor',
        'position',
        'state',
        'start_time',
        'duration_min',
        'media_entry_id',
        'progress_awarded',
        'closing_note',
        'done_at',
    ];

    protected function casts(): array
    {
        return [
            'position' => 'integer',
            'duration_min' => 'integer',
            'progress_awarded' => 'integer',
            'done_at' => 'datetime',
        ];
    }

    public function day(): BelongsTo
    {
        return $this->belongsTo(Day::class, 'day_id');
    }

    public function task(): BelongsTo
    {
        return $this->belongsTo(ProjectTask::class, 'task_id');
    }

    public function rule(): BelongsTo
    {
        return $this->belongsTo(PlanRule::class, 'rule_id');
    }

    public function afterItem(): BelongsTo
    {
        return $this->belongsTo(self::class, 'after_item_id');
    }

    public function children(): HasMany
    {
        return $this->hasMany(self::class, 'after_item_id');
    }

    public function mediaEntry(): BelongsTo
    {
        return $this->belongsTo(MediaEntry::class, 'media_entry_id');
    }

    protected static function booted(): void
    {
        static::saving(function (DayItem $item) {
            // Los nulos dejan actuar el default de la columna (anchor, state, kind).
            if ($item->anchor !== null && ! in_array($item->anchor, self::ANCHORS, true)) {
                throw ValidationException::withMessages([
                    'anchor' => __('today.model.day_item.invalid_anchor'),
                ]);
            }

            if ($item->state !== null && ! in_array($item->state, self::STATES, true)) {
                throw ValidationException::withMessages([
                    'state' => __('today.model.day_item.invalid_state'),
                ]);
            }

            if ($item->kind !== null && ! in_array($item->kind, self::KINDS, true)) {
                throw ValidationException::withMessages([
                    'kind' => __('today.model.day_item.invalid_kind'),
                ]);
            }
        });
    }
}
