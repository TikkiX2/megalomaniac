<?php

declare(strict_types=1);

namespace App\Media;

use App\Media\Contracts\MediaProvider;
use App\Media\Sources\AniListSource;
use App\Media\Sources\IgdbSource;
use App\Media\Sources\MusicBrainzSource;
use App\Media\Sources\OpenLibrarySource;
use App\Media\Sources\TmdbSource;
use Illuminate\Contracts\Foundation\Application;
use Illuminate\Support\ServiceProvider;

/**
 * Wires the media source registry.
 *
 * Each adapter wave appends its concrete class to PROVIDERS; the manager is a
 * singleton built from the `media.providers` tag so tests can bind a manager
 * over fakes without touching production bindings.
 */
class MediaServiceProvider extends ServiceProvider
{
    /**
     * @var array<int, class-string<MediaProvider>>
     */
    public const PROVIDERS = [
        TmdbSource::class,
        MusicBrainzSource::class,
        OpenLibrarySource::class,
        AniListSource::class,
        IgdbSource::class,
    ];

    public function register(): void
    {
        $this->app->tag(self::providers(), 'media.providers');

        $this->app->singleton(MediaSourceManager::class, static fn (Application $app): MediaSourceManager => new MediaSourceManager(
            $app->tagged('media.providers'),
        ));
    }

    /**
     * Adapter classes that exist right now.
     *
     * PROVIDERS also lists adapters introduced by later tasks; tagging a class
     * string before the class exists would make MediaSourceManager unresolvable
     * from the container, so the tag only receives loadable classes.
     *
     * @return array<int, class-string<MediaProvider>>
     */
    public static function providers(): array
    {
        return array_values(array_filter(
            self::PROVIDERS,
            static fn (string $provider): bool => class_exists($provider),
        ));
    }
}
