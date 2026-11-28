<?php

namespace App\Settings\Enums;

enum UiTheme: string
{
    case Ember = 'ember';
    case Ps3 = 'ps3';
    case Wii = 'wii';
    case Metro = 'metro';

    /** @return list<string> */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }

    public function isDark(): bool
    {
        return $this !== self::Wii;
    }
}
