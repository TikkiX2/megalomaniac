<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

/**
 * A user-owned label attached to library entries.
 *
 * Names are normalized (trimmed, lowercased, whitespace collapsed) before they
 * reach this model, so `(user_id, name)` is both the natural key and the
 * uniqueness guarantee the service relies on.
 */
class MediaTag extends Model
{
    use HasFactory;

    protected $fillable = ['user_id', 'name'];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function mediaEntries(): BelongsToMany
    {
        return $this->belongsToMany(MediaEntry::class, 'media_entry_tag')->withTimestamps();
    }

    public function scopeForUser(Builder $query, User|int $user): Builder
    {
        return $query->where('user_id', $user instanceof User ? $user->getKey() : $user);
    }
}
