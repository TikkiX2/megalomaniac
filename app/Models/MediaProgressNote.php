<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A note pinned to one unit (episode, chapter, page) of a library entry.
 *
 * The unit is identified by its 1-based position, so the table stores one row
 * per unit of an entry: saving the same unit again replaces the text.
 */
class MediaProgressNote extends Model
{
    use HasFactory;

    protected $fillable = ['media_entry_id', 'unit_index', 'body'];

    protected function casts(): array
    {
        return [
            'unit_index' => 'integer',
        ];
    }

    public function mediaEntry(): BelongsTo
    {
        return $this->belongsTo(MediaEntry::class);
    }
}
