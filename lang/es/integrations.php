<?php

return [
    'groups' => [
        'content' => 'Contenido',
        'infra' => 'Infra',
        'dev' => 'Dev',
        'google' => 'Google',
        'home' => 'Hogar',
        'media' => 'Media',
        'music' => 'Música',
        'mcp' => 'MCP',
        'communication' => 'Comunicación',
        'other' => 'Otros',
    ],
    'connectors' => [
        'jellyseerr' => [
            'description' => 'Pedidos de media: aprobar, rechazar y buscar.',
            'auth_fields' => [
                'api_key' => [
                    'label' => 'API Key',
                    'help' => 'Settings → General en Jellyseerr.',
                ],
            ],
        ],
        'prowlarr' => [
            'description' => 'Indexadores y búsqueda unificada.',
            'auth_fields' => [
                'api_key' => [
                    'label' => 'API Key',
                    'help' => 'Settings → General → Security en Prowlarr.',
                ],
            ],
        ],
        'qbittorrent' => [
            'description' => 'Torrents: lista, agregar, pausar y borrar.',
            'auth_fields' => [
                'username' => ['label' => 'Usuario'],
                'password' => ['label' => 'Contraseña'],
            ],
        ],
        'radarr' => [
            'description' => 'Películas: biblioteca, cola, calendario y búsquedas.',
            'auth_fields' => [
                'api_key' => [
                    'label' => 'API Key',
                    'help' => 'Settings → General → Security en Radarr.',
                ],
            ],
        ],
        'sonarr' => [
            'description' => 'Series: biblioteca, cola, calendario y búsquedas.',
            'auth_fields' => [
                'api_key' => [
                    'label' => 'API Key',
                    'help' => 'Settings → General → Security en Sonarr.',
                ],
            ],
        ],
        'docker' => [
            'description' => 'Contenedores, imágenes, volúmenes y red, local o por SSH.',
        ],
        'github' => [
            'description' => 'Repositorios, issues, pull requests, Actions y notificaciones.',
            'auth_fields' => [
                'token' => [
                    'label' => 'Token de acceso personal',
                    'help' => 'Fine-grained token con permisos de lectura/escritura en los repos que quieras operar. Para GitHub Enterprise, cambiá la base URL.',
                ],
            ],
        ],
        'google' => [
            'description' => 'Drive, Gmail y Calendar con OAuth.',
            'auth_fields' => [
                'oauth' => [
                    'label' => 'Conectar con Google',
                    'help' => 'Se abre el consentimiento de Google (Drive, Gmail y Calendar).',
                ],
            ],
        ],
        'home_assistant' => [
            'description' => 'Estados, servicios, escenas y plantillas.',
            'auth_fields' => [
                'token' => [
                    'label' => 'Token de acceso de larga duración',
                    'help' => 'Perfil → Tokens de acceso de larga duración en Home Assistant.',
                ],
            ],
        ],
        'jellyfin' => [
            'description' => 'Servidor multimedia: biblioteca, sesiones y tareas.',
            'auth_fields' => [
                'api_key' => [
                    'label' => 'API Key',
                    'help' => 'Dashboard → API Keys en Jellyfin.',
                ],
            ],
        ],
        'listenbrainz' => [
            'description' => 'Scrobbles y estadísticas de escucha.',
            'auth_fields' => [
                'token' => [
                    'label' => 'Token de usuario',
                    'help' => 'Opcional: sin token funcionan las lecturas públicas. Fijá el usuario en opciones o pasalo por parámetro.',
                ],
            ],
        ],
        'mcp' => [
            'description' => 'Servidor MCP remoto (Notion, Linear, Sentry…): tools, resources y prompts.',
            'auth_fields' => [
                'token' => [
                    'label' => 'Bearer token (opcional)',
                    'help' => 'Para servidores MCP con token. Si el server pide OAuth, dejalo vacío y usá el botón Conectar.',
                ],
                'client_id' => [
                    'label' => 'OAuth client_id (opcional)',
                    'help' => 'Solo si el server no soporta registro dinámico (DCR).',
                ],
                'client_secret' => ['label' => 'OAuth client_secret (opcional)'],
                'scope' => ['label' => 'OAuth scope (opcional)'],
            ],
        ],
        'notion' => [
            'description' => 'Búsqueda, páginas y bases de datos de Notion.',
            'auth_fields' => [
                'token' => [
                    'label' => 'Token de integración interna',
                    'help' => 'notion.so/my-integrations → crear integración y compartir las páginas con ella.',
                ],
            ],
        ],
        'proxmox' => [
            'description' => 'VMs y contenedores LXC: estado, encendido, snapshots y tareas.',
            'auth_fields' => [
                'token_id' => [
                    'label' => 'Token ID',
                    'help' => 'Formato USUARIO@REALM!TOKENID, p. ej. root@pam!megalomaniac.',
                ],
                'token_secret' => ['label' => 'Token Secret'],
            ],
        ],
        'reddit' => [
            'description' => 'Subreddits, búsqueda, posts, comentarios y votos.',
            'auth_fields' => [
                'client_id' => [
                    'label' => 'Client ID',
                    'help' => 'reddit.com/prefs/apps → crear app tipo "web app".',
                ],
                'client_secret' => ['label' => 'Client secret'],
            ],
        ],
        'rss' => [
            'description' => 'Feeds RSS/Atom: cualquier blog, sitio o Hacker News.',
        ],
        'telegram' => [
            'description' => 'Bot de Telegram: enviar mensajes, recibir updates y webhooks.',
            'auth_fields' => [
                'token' => [
                    'label' => 'Bot token',
                    'help' => 'Te lo da @BotFather. En opciones podés fijar un chat_id por defecto.',
                ],
            ],
        ],
        'youtube' => [
            'description' => 'Búsqueda, canales, videos y playlists (Data API v3).',
            'auth_fields' => [
                'api_key' => [
                    'label' => 'API Key',
                    'help' => 'Google Cloud Console → YouTube Data API v3 → credenciales → API key.',
                ],
            ],
        ],
    ],
];
