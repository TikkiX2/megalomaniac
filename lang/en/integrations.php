<?php

return [
    'groups' => [
        'content' => 'Content',
        'infra' => 'Infrastructure',
        'dev' => 'Dev',
        'google' => 'Google',
        'home' => 'Home',
        'media' => 'Media',
        'music' => 'Music',
        'mcp' => 'MCP',
        'communication' => 'Communication',
        'other' => 'Other',
    ],
    'connectors' => [
        'jellyseerr' => [
            'description' => 'Media requests: approve, reject and search.',
            'auth_fields' => [
                'api_key' => [
                    'label' => 'API Key',
                    'help' => 'Settings → General in Jellyseerr.',
                ],
            ],
        ],
        'prowlarr' => [
            'description' => 'Indexers and unified search.',
            'auth_fields' => [
                'api_key' => [
                    'label' => 'API Key',
                    'help' => 'Settings → General → Security in Prowlarr.',
                ],
            ],
        ],
        'qbittorrent' => [
            'description' => 'Torrents: list, add, pause and delete.',
            'auth_fields' => [
                'username' => ['label' => 'Username'],
                'password' => ['label' => 'Password'],
            ],
        ],
        'radarr' => [
            'description' => 'Movies: library, queue, calendar and searches.',
            'auth_fields' => [
                'api_key' => [
                    'label' => 'API Key',
                    'help' => 'Settings → General → Security in Radarr.',
                ],
            ],
        ],
        'sonarr' => [
            'description' => 'Series: library, queue, calendar and searches.',
            'auth_fields' => [
                'api_key' => [
                    'label' => 'API Key',
                    'help' => 'Settings → General → Security in Sonarr.',
                ],
            ],
        ],
        'docker' => [
            'description' => 'Containers, images, volumes and network, locally or via SSH.',
        ],
        'github' => [
            'description' => 'Repositories, issues, pull requests, Actions and notifications.',
            'auth_fields' => [
                'token' => [
                    'label' => 'Personal access token',
                    'help' => 'Fine-grained token with read/write permissions on the repositories you want to operate. For GitHub Enterprise, change the base URL.',
                ],
            ],
        ],
        'google' => [
            'description' => 'Drive, Gmail and Calendar with OAuth.',
            'auth_fields' => [
                'oauth' => [
                    'label' => 'Connect with Google',
                    'help' => 'Opens Google consent (Drive, Gmail and Calendar).',
                ],
            ],
        ],
        'home_assistant' => [
            'description' => 'States, services, scenes and templates.',
            'auth_fields' => [
                'token' => [
                    'label' => 'Long-lived access token',
                    'help' => 'Profile → Long-lived access tokens in Home Assistant.',
                ],
            ],
        ],
        'jellyfin' => [
            'description' => 'Media server: library, sessions and tasks.',
            'auth_fields' => [
                'api_key' => [
                    'label' => 'API Key',
                    'help' => 'Dashboard → API Keys in Jellyfin.',
                ],
            ],
        ],
        'listenbrainz' => [
            'description' => 'Scrobbles and listening stats.',
            'auth_fields' => [
                'token' => [
                    'label' => 'User token',
                    'help' => 'Optional: public reads work without a token. Set the user in options or pass it as a parameter.',
                ],
            ],
        ],
        'mcp' => [
            'description' => 'Remote MCP server (Notion, Linear, Sentry…): tools, resources and prompts.',
            'auth_fields' => [
                'token' => [
                    'label' => 'Bearer token (optional)',
                    'help' => 'For MCP servers with a token. If the server asks for OAuth, leave it empty and use the Connect button.',
                ],
                'client_id' => [
                    'label' => 'OAuth client_id (optional)',
                    'help' => 'Only if the server does not support dynamic client registration (DCR).',
                ],
                'client_secret' => ['label' => 'OAuth client_secret (optional)'],
                'scope' => ['label' => 'OAuth scope (optional)'],
            ],
        ],
        'notion' => [
            'description' => 'Search, pages and databases in Notion.',
            'auth_fields' => [
                'token' => [
                    'label' => 'Internal integration token',
                    'help' => 'notion.so/my-integrations → create an integration and share the pages with it.',
                ],
            ],
        ],
        'proxmox' => [
            'description' => 'VMs and LXC containers: status, power, snapshots and tasks.',
            'auth_fields' => [
                'token_id' => [
                    'label' => 'Token ID',
                    'help' => 'Format USER@REALM!TOKENID, e.g. root@pam!megalomaniac.',
                ],
                'token_secret' => ['label' => 'Token Secret'],
            ],
        ],
        'reddit' => [
            'description' => 'Subreddits, search, posts, comments and votes.',
            'auth_fields' => [
                'client_id' => [
                    'label' => 'Client ID',
                    'help' => 'reddit.com/prefs/apps → create a "web app" type app.',
                ],
                'client_secret' => ['label' => 'Client secret'],
            ],
        ],
        'rss' => [
            'description' => 'RSS/Atom feeds: any blog, site or Hacker News.',
        ],
        'telegram' => [
            'description' => 'Telegram bot: send messages, receive updates and webhooks.',
            'auth_fields' => [
                'token' => [
                    'label' => 'Bot token',
                    'help' => 'Provided by @BotFather. In options you can set a default chat_id.',
                ],
            ],
        ],
        'youtube' => [
            'description' => 'Search, channels, videos and playlists (Data API v3).',
            'auth_fields' => [
                'api_key' => [
                    'label' => 'API Key',
                    'help' => 'Google Cloud Console → YouTube Data API v3 → credentials → API key.',
                ],
            ],
        ],
    ],
];
