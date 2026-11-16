<?php

declare(strict_types=1);

namespace App\Media\Enums;

enum MediaStatus: string
{
    case Pending = 'pending';
    case InProgress = 'in_progress';
    case Completed = 'completed';
    case Dropped = 'dropped';

    /** @return array<int, string> */
    public static function values(): array
    {
        return array_map(fn (self $case): string => $case->value, self::cases());
    }

    public function label(): string
    {
        return match ($this) {
            self::Pending => 'Pendiente',
            self::InProgress => 'En curso',
            self::Completed => 'Terminada',
            self::Dropped => 'Abandonada',
        };
    }
}
