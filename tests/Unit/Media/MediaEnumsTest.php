<?php

use App\Media\Enums\MediaSource;
use App\Media\Enums\MediaStatus;
use App\Media\Enums\MediaType;
use App\Media\Enums\ProgressUnit;

it('maps every type to its labels, source and unit', function () {
    expect(MediaType::Movie->label())->toBe('Película')
        ->and(MediaType::Movie->primarySource())->toBe(MediaSource::Tmdb)
        ->and(MediaType::Movie->progressUnit())->toBe(ProgressUnit::Views)
        ->and(MediaType::Album->primarySource())->toBe(MediaSource::MusicBrainz)
        ->and(MediaType::Album->progressUnit())->toBe(ProgressUnit::Tracks)
        ->and(MediaType::Book->primarySource())->toBe(MediaSource::OpenLibrary)
        ->and(MediaType::Book->progressUnit())->toBe(ProgressUnit::Pages)
        ->and(MediaType::Manga->primarySource())->toBe(MediaSource::AniList)
        ->and(MediaType::Manga->progressUnit())->toBe(ProgressUnit::Chapters)
        ->and(MediaType::Anime->progressUnit())->toBe(ProgressUnit::Episodes)
        ->and(MediaType::Game->primarySource())->toBe(MediaSource::Igdb)
        ->and(MediaType::Game->progressUnit())->toBe(ProgressUnit::Hours);
});

it('builds public source urls and leaves manual or igdb without one', function () {
    expect(MediaSource::Tmdb->externalUrl(MediaType::Movie, '603'))->toBe('https://www.themoviedb.org/movie/603')
        ->and(MediaSource::MusicBrainz->externalUrl(MediaType::Album, 'abc'))->toBe('https://musicbrainz.org/release-group/abc')
        ->and(MediaSource::OpenLibrary->externalUrl(MediaType::Book, 'OL1W'))->toBe('https://openlibrary.org/works/OL1W')
        ->and(MediaSource::AniList->externalUrl(MediaType::Anime, '21'))->toBe('https://anilist.co/anime/21')
        ->and(MediaSource::AniList->externalUrl(MediaType::Manga, '21'))->toBe('https://anilist.co/manga/21')
        ->and(MediaSource::Igdb->externalUrl(MediaType::Game, '1'))->toBeNull()
        ->and(MediaSource::Manual->externalUrl(MediaType::Movie, null))->toBeNull();
});

it('exposes enumerable values for forms', function () {
    expect(MediaType::values())->toBe(['movie', 'album', 'book', 'manga', 'anime', 'game'])
        ->and(MediaStatus::values())->toBe(['pending', 'in_progress', 'completed', 'dropped'])
        ->and(ProgressUnit::values())->toBe(['views', 'tracks', 'pages', 'chapters', 'episodes', 'hours'])
        ->and(MediaSource::values())->toBe(['tmdb', 'musicbrainz', 'openlibrary', 'anilist', 'igdb', 'manual']);
});
