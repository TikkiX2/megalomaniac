<?php

declare(strict_types=1);

namespace App\Media\Enums;

enum MediaType: string
{
    case Movie = 'movie';
    case Album = 'album';
    case Book = 'book';
    case Manga = 'manga';
    case Anime = 'anime';
    case Game = 'game';

    /** @return array<int, string> */
    public static function values(): array
    {
        return array_map(fn (self $case): string => $case->value, self::cases());
    }

    public function label(): string
    {
        return match ($this) {
            self::Movie => 'Película',
            self::Album => 'Álbum',
            self::Book => 'Libro',
            self::Manga => 'Manga',
            self::Anime => 'Anime',
            self::Game => 'Juego',
        };
    }

    public function primarySource(): MediaSource
    {
        return match ($this) {
            self::Movie => MediaSource::Tmdb,
            self::Album => MediaSource::MusicBrainz,
            self::Book => MediaSource::OpenLibrary,
            self::Manga, self::Anime => MediaSource::AniList,
            self::Game => MediaSource::Igdb,
        };
    }

    public function progressUnit(): ProgressUnit
    {
        return match ($this) {
            self::Movie => ProgressUnit::Views,
            self::Album => ProgressUnit::Tracks,
            self::Book => ProgressUnit::Pages,
            self::Manga => ProgressUnit::Chapters,
            self::Anime => ProgressUnit::Episodes,
            self::Game => ProgressUnit::Hours,
        };
    }

    /**
     * Types whose progress is split into numbered units, so each unit can
     * carry a note of its own.
     *
     * A movie is one unit and an album is listened to as a whole, and the
     * hours of a game are not addressable as positions: none of them get
     * per-unit notes.
     */
    public function supportsUnitNotes(): bool
    {
        return match ($this) {
            self::Anime, self::Manga, self::Book => true,
            self::Movie, self::Album, self::Game => false,
        };
    }
}
