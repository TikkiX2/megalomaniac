<?php

return [
    'cache_ttl' => (int) env('MEDIA_CACHE_TTL', 21600),

    // Local poster cache: the remote `cover_url` is downloaded once, served
    // from the private disk and falls back to the source when it is missing.
    'cover_disk' => env('MEDIA_COVER_DISK', 'local'),
    'cover_directory' => 'media/covers',
    'cover_max_bytes' => (int) env('MEDIA_COVER_MAX_BYTES', 5_242_880),
    'cover_timeout' => (int) env('MEDIA_COVER_TIMEOUT', 15),
    'cover_max_redirects' => 3,

    'http' => [
        'timeout' => (int) env('MEDIA_HTTP_TIMEOUT', 6),
        'user_agent' => env('MEDIA_USER_AGENT', 'MegalomaniacMedia/1.0 (https://megalomaniac.tikkix2.space)'),
    ],
    'tmdb' => [
        'key' => env('TMDB_API_KEY'),
        'language' => env('TMDB_LANGUAGE', 'es-AR'),
    ],
    'igdb' => [
        'client_id' => env('IGDB_CLIENT_ID'),
        'client_secret' => env('IGDB_CLIENT_SECRET'),
    ],
];
