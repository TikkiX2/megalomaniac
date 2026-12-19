<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Validation\ValidationException;

class PlanRule extends Model
{
    use HasFactory;

    public const KINDS = ['obligation', 'task', 'media'];

    protected $table = 'plan_rules';

    protected $fillable = [
        'user_id',
        'title',
        'kind',
        'task_id',
        'media_entry_id',
        'weekdays',
        'anchor',
        'after_rule_id',
        'start_time',
        'duration_min',
        'position',
        'active',
    ];

    protected function casts(): array
    {
        return [
            'weekdays' => 'array',
            'active' => 'boolean',
            'position' => 'integer',
            'duration_min' => 'integer',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function task(): BelongsTo
    {
        return $this->belongsTo(ProjectTask::class, 'task_id');
    }

    public function mediaEntry(): BelongsTo
    {
        return $this->belongsTo(MediaEntry::class, 'media_entry_id');
    }

    public function afterRule(): BelongsTo
    {
        return $this->belongsTo(self::class, 'after_rule_id');
    }

    public function chainedRules(): HasMany
    {
        return $this->hasMany(self::class, 'after_rule_id');
    }

    public function occurrences(): HasMany
    {
        return $this->hasMany(DayItem::class, 'rule_id');
    }

    public function scopeActiveForWeekday(Builder $query, int $weekday): Builder
    {
        return $query->where('active', true)->whereJsonContains('weekdays', $weekday);
    }

    protected static function booted(): void
    {
        static::saving(function (PlanRule $rule): void {
            // `plan_rules.title` es `string(160)`: SQLite no lo hace cumplir y
            // Postgres sí, así que la longitud se valida en todo camino de
            // escritura para no depender del driver.
            if (mb_strlen((string) $rule->title) > 160) {
                throw ValidationException::withMessages([
                    'title' => __('today.model.plan_rule.title_max'),
                ]);
            }

            if (! in_array($rule->kind, self::KINDS, true)) {
                throw ValidationException::withMessages([
                    'kind' => __('today.model.plan_rule.invalid_kind'),
                ]);
            }

            if (! in_array($rule->anchor, DayItem::ANCHORS, true)) {
                throw ValidationException::withMessages([
                    'anchor' => __('today.model.plan_rule.invalid_anchor'),
                ]);
            }

            if (! self::hasValidWeekdays($rule->weekdays)) {
                throw ValidationException::withMessages([
                    'weekdays' => __('today.model.plan_rule.invalid_weekdays'),
                ]);
            }

            // Solo se exige el vínculo cuando la escritura crea la regla o
            // toca el tipo/enlaces. Un enlace borrado en cascada (`nullOnDelete`)
            // deja la regla editable para renombrar, activar o desactivar.
            if (! $rule->exists || $rule->isDirty(['kind', 'task_id', 'media_entry_id'])) {
                $linkErrors = self::linkErrors($rule->kind, $rule->task_id, $rule->media_entry_id);

                if ($linkErrors !== []) {
                    throw ValidationException::withMessages($linkErrors);
                }
            }

            if (self::createsCycle($rule)) {
                throw ValidationException::withMessages([
                    'after_rule_id' => __('today.model.plan_rule.cycle'),
                ]);
            }
        });
    }

    /**
     * El `kind` manda: cada tipo exige su enlace y prohíbe el del otro. Se usa
     * tanto en el modelo (todo camino de escritura) como en el controlador
     * (para responder con el campo exacto en vez de nulificarlo en silencio).
     *
     * @return array<string, string>
     */
    public static function linkErrors(mixed $kind, mixed $taskId, mixed $mediaEntryId): array
    {
        if ($kind === 'task') {
            return array_filter([
                'task_id' => $taskId === null ? __('today.model.plan_rule.task_needs_task') : null,
                'media_entry_id' => $mediaEntryId !== null ? __('today.model.plan_rule.task_cannot_link_media') : null,
            ], fn (mixed $message): bool => $message !== null);
        }

        if ($kind === 'media') {
            return array_filter([
                'media_entry_id' => $mediaEntryId === null ? __('today.model.plan_rule.media_needs_media') : null,
                'task_id' => $taskId !== null ? __('today.model.plan_rule.media_cannot_link_task') : null,
            ], fn (mixed $message): bool => $message !== null);
        }

        return array_filter([
            'task_id' => $taskId !== null ? __('today.model.plan_rule.obligation_cannot_link_task') : null,
            'media_entry_id' => $mediaEntryId !== null ? __('today.model.plan_rule.obligation_cannot_link_media') : null,
        ], fn (mixed $message): bool => $message !== null);
    }

    private static function hasValidWeekdays(mixed $weekdays): bool
    {
        if (! is_array($weekdays) || $weekdays === [] || count($weekdays) > 7) {
            return false;
        }

        foreach ($weekdays as $weekday) {
            if (! is_int($weekday) || $weekday < 0 || $weekday > 6) {
                return false;
            }
        }

        return count(array_unique($weekdays)) === count($weekdays);
    }

    private static function createsCycle(PlanRule $rule): bool
    {
        $visited = [];
        $cursor = $rule->after_rule_id === null
            ? null
            : static::query()->find($rule->after_rule_id);

        while ($cursor !== null) {
            if ($rule->exists && $cursor->getKey() === $rule->getKey()) {
                return true;
            }

            if (isset($visited[$cursor->getKey()])) {
                return true;
            }

            $visited[$cursor->getKey()] = true;

            if (count($visited) > 10) {
                return true;
            }

            $cursor = $cursor->after_rule_id === null
                ? null
                : static::query()->find($cursor->after_rule_id);
        }

        return false;
    }
}
