<?php

return [
    'cache_ttl' => (int) env('MEDIA_CACHE_TTL', 21600),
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
