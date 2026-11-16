<?php

declare(strict_types=1);

namespace App\Media\Enums;

enum ProgressUnit: string
{
    case Views = 'views';
    case Tracks = 'tracks';
    case Pages = 'pages';
    case Chapters = 'chapters';
    case Episodes = 'episodes';
    case Hours = 'hours';

    /** @return array<int, string> */
    public static function values(): array
    {
        return array_map(fn (self $case): string => $case->value, self::cases());
    }

    public function label(): string
    {
        return match ($this) {
            self::Views => 'vistas',
            self::Tracks => 'pistas',
            self::Pages => 'páginas',
            self::Chapters => 'capítulos',
            self::Episodes => 'episodios',
            self::Hours => 'horas',
        };
    }
}
