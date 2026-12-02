<?php

namespace App\Settings\Enums;

enum UiTheme: string
{
    case Ember = 'ember';
    case Ps3 = 'ps3';
    case Wii = 'wii';
    case Metro = 'metro';
    case Editorial = 'editorial';
    case W98 = 'w98';
    case Rack = 'rack';

    /** @return list<string> */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }

    public function isDark(): bool
    {
        return match ($this) {
            self::Wii, self::Editorial, self::W98 => false,
            default => true,
        };
    }
}
