<?php

namespace App\Projects\Enums;

enum ProjectStatus: string
{
    case Pending = 'pending';
    case InProgress = 'in_progress';
    case Completed = 'completed';
    case Cancelled = 'cancelled';
    case Maintenance = 'maintenance';
    case Postponed = 'postponed';

    public function label(): string
    {
        return match ($this) {
            self::Pending => 'Pendiente',
            self::InProgress => 'En Progreso',
            self::Completed => 'Completado',
            self::Cancelled => 'Cancelado',
            self::Maintenance => 'Mantenimiento',
            self::Postponed => 'Pospuesto',
        };
    }

    public function color(): string
    {
        return match ($this) {
            self::Pending => 'amber',
            self::InProgress => 'primary',
            self::Completed => 'emerald',
            self::Cancelled => 'rose',
            self::Maintenance => 'violet',
            self::Postponed => 'sky',
        };
    }

    public function isActive(): bool
    {
        return in_array($this, [self::Pending, self::InProgress, self::Maintenance], true);
    }

    public function isCompleted(): bool
    {
        return $this === self::Completed;
    }

    public function isPseudoFinal(): bool
    {
        return in_array($this, [self::Cancelled, self::Postponed], true);
    }

    /**
     * @return array<int, string>
     */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }

    /**
     * @return array<int, string>
     */
    public static function activeValues(): array
    {
        return self::valuesFor([self::Pending, self::InProgress, self::Maintenance]);
    }

    /**
     * @return array<int, string>
     */
    public static function personalValues(): array
    {
        return self::valuesFor([self::Pending, self::InProgress, self::Completed, self::Cancelled, self::Maintenance, self::Postponed]);
    }

    /**
     * @return array<int, string>
     */
    public static function freelanceValues(): array
    {
        return self::valuesFor([self::Pending, self::InProgress, self::Completed, self::Cancelled, self::Maintenance, self::Postponed]);
    }

    /**
     * @param  array<int, self>  $cases
     * @return array<int, string>
     */
    private static function valuesFor(array $cases): array
    {
        return array_map(fn (self $case): string => $case->value, $cases);
    }
}
