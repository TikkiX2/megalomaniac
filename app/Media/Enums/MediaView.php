<?php

declare(strict_types=1);

namespace App\Media\Enums;

/**
 * Layout requested for the library page.
 *
 * The view is a server prop (not only a client preference) because it changes
 * the payload: the console ships short shelves per status, every other mode
 * ships one page of the paginated list.
 */
enum MediaView: string
{
    case Console = 'console';
    case Grid = 'grid';
    case Shelf = 'shelf';
    case List = 'list';

    /** Summaries per page of the paginated views. */
    public const PER_PAGE = 60;

    /** Summaries each console shelf previews. */
    public const SHELF_LIMIT = 12;

    /** @return array<int, string> */
    public static function values(): array
    {
        return array_map(fn (self $case): string => $case->value, self::cases());
    }

    public function isConsole(): bool
    {
        return $this === self::Console;
    }
}
