<?php

declare(strict_types=1);

namespace App\Media\Enums;

enum MediaSource: string
{
    case Tmdb = 'tmdb';
    case MusicBrainz = 'musicbrainz';
    case OpenLibrary = 'openlibrary';
    case AniList = 'anilist';
    case Igdb = 'igdb';
    case Manual = 'manual';

    /** @return array<int, string> */
    public static function values(): array
    {
        return array_map(fn (self $case): string => $case->value, self::cases());
    }

    public function label(): string
    {
        return match ($this) {
            self::Tmdb => 'TMDB',
            self::MusicBrainz => 'MusicBrainz',
            self::OpenLibrary => 'OpenLibrary',
            self::AniList => 'AniList',
            self::Igdb => 'IGDB',
            self::Manual => 'Manual',
        };
    }

    public function externalUrl(MediaType $type, ?string $externalId): ?string
    {
        if ($externalId === null) {
            return null;
        }

        return match ($this) {
            self::Tmdb => 'https://www.themoviedb.org/movie/'.$externalId,
            self::MusicBrainz => 'https://musicbrainz.org/release-group/'.$externalId,
            self::OpenLibrary => 'https://openlibrary.org/works/'.$externalId,
            self::AniList => 'https://anilist.co/'.$this->aniListSection($type).'/'.$externalId,
            self::Igdb, self::Manual => null,
        };
    }

    /** @return 'anime'|'manga' */
    private function aniListSection(MediaType $type): string
    {
        return $type === MediaType::Manga ? 'manga' : 'anime';
    }
}
