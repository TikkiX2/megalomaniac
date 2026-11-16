# Módulo Multimedia

Biblioteca personal de películas, álbumes, libros, mangas, animes y juegos. Se importa la metadata desde bases públicas (búsqueda remota + autocompletado) y la fila guardada conserva lo importado más el estado, progreso, puntuación, reseña y favorito del usuario.

Modelo: `MediaEntry` (tabla `media_entries`). No hay modelos hijos: el progreso es genérico y la reseña vive como JSON en la misma fila.

## Rutas

Prefijo `/multimedia`, middleware `auth` + `verified`, nombres `media.*`.

| Ruta | Método | Nombre | Descripción |
|---|---|---|---|
| `/multimedia` | GET | `media.index` | Página Inertia con la biblioteca, hero, contadores y opciones de filtro. |
| `/multimedia` | POST | `media.store` | Crea una obra desde un candidato remoto o el formulario manual. |
| `/multimedia/buscar?type=&q=` | GET | `media.search` | JSON `{ candidates, failed_sources }`; `throttle:30,1`. `q` 2–120. |
| `/multimedia/{mediaEntry}` | GET | `media.show` | JSON de detalle (reseña completa, sinopsis, metadata, URL externa). |
| `/multimedia/{mediaEntry}` | PATCH | `media.update` | Edición parcial: estado, rating, reseña, favorito, progreso. |
| `/multimedia/{mediaEntry}` | DELETE | `media.destroy` | Borra la obra del usuario. |
| `/multimedia/{mediaEntry}/progreso` | POST | `media.progress` | Avance rápido (`current`); clamp al total. |

`{mediaEntry}` se resuelve con un route binding filtrado por `user_id`: un id ajeno responde 404.

## Enums (`app/Media/Enums`)

- `MediaType`: `movie`, `album`, `book`, `manga`, `anime`, `game`.
- `MediaSource`: `tmdb`, `musicbrainz`, `openlibrary`, `anilist`, `igdb`, `manual`.
- `MediaStatus`: `pending`, `in_progress`, `completed`, `dropped`.
- `ProgressUnit`: `views` (película), `tracks` (álbum), `pages` (libro), `chapters` (manga), `episodes` (anime), `hours` (juego).

Cada tipo define su fuente primaria y su unidad por defecto (`MediaType::primarySource()` / `progressUnit()`).

## Tabla `media_entries`

| Grupo | Columnas |
|---|---|
| Identidad | `id`, `user_id` (FK users, cascade), `type`, `title`, `original_title`, `year`, `creator` (director/artista/autor/estudio), `synopsis`, `cover_url` (2048), `genres` (JSON), `metadata` (JSON) |
| Origen | `external_source`, `external_id` (128, nullable) |
| Seguimiento | `status` (default `pending`), `rating` (decimal 3,1; 0–10), `review` (JSON Yoopta), `review_text` (texto plano), `favorite`, `progress_current`, `progress_total` (nullable), `progress_unit`, `started_at`, `finished_at` |
| Auditoría | `created_at`, `updated_at` |

Índices: `type`, `(user_id, type, status)` y único `(user_id, external_source, external_id)`.

Reglas de importación: el `year` acepta **1–2100** (los libros clásicos pueden traer años muy antiguos y el adapter los devuelve así); `genres` se recorta a **20 etiquetas de 60 caracteres**. `external_source` debe ser la fuente primaria del `type` (un libro no puede traer un id de TMDB), y una fuente externa exige `external_id`; una fila `manual` no puede tenerlo. Importar dos veces la misma obra del mismo usuario responde error de validación en `external_id`. `metadata` guarda extras del origen (p. ej. `runtime` de TMDB, `platforms`/`slug` de IGDB).

## Fuentes externas

Todos los adapters implementan `App\Media\Contracts\MediaProvider` (`source`, `supports`, `search`, `lookup`) y se registran en `MediaServiceProvider::PROVIDERS`. `MediaSourceManager` hace el fan-out y aísla cada fuente: una respuesta HTTP no-2xx (incluido un 429) o un payload inválido no lanza — el adapter devuelve una lista vacía (o `null` en un lookup). Solo una excepción que escape del adapter (timeout, conexión/DNS) termina en `failed_sources`, nunca en un 500.

| Tipo | Fuente | Endpoints | Credenciales |
|---|---|---|---|
| Película | TMDB | `api.themoviedb.org/3/search/movie`, `/movie/{id}`; imágenes `image.tmdb.org/t/p/w500` | `TMDB_API_KEY` |
| Álbum | MusicBrainz + Cover Art Archive | `musicbrainz.org/ws/2/release-group`: búsqueda con `releasegroup:"…" AND primarytype:album` + `limit=10`; lookup con `inc=artist-credits`; portada `coverartarchive.org/release-group/{mbid}/front-250` | Ninguna; `User-Agent` obligatorio |
| Libro | Open Library | `openlibrary.org/search.json`, `/works/{id}.json`; portada `covers.openlibrary.org/b/id/{id}-L.jpg` | Ninguna |
| Anime / Manga | AniList | GraphQL `graphql.anilist.co` (10 resultados) | Ninguna |
| Juego | IGDB | Token Twitch `id.twitch.tv/oauth2/token` (client credentials) + `api.igdb.com/v4/games` (10 resultados) | `IGDB_CLIENT_ID`, `IGDB_CLIENT_SECRET` |
| Cualquiera | `manual` | Ninguno (no toca la red) | — |

Búsqueda: los adapters devuelven hasta 10 candidatos salvo TMDB, que usa el límite por defecto de su API. `lookup` rellena campos ausentes al importar; si falla, se guarda lo enviado por el formulario.

**IMDb no se usa directamente**: no tiene API pública gratuita. TMDB cubre la metadata de películas.

### Caché

- Búsquedas: clave `media:search:{source}:{type}:{sha1(query)}`, TTL `MEDIA_CACHE_TTL` (default **21600 s = 6 h**). Los resultados vacíos no se cachean, para que una API key ausente o una caída no se convierta en un fallo silencioso durante todo el TTL.
- Token IGDB: `media:igdb:token`, ~50 días; se invalida y refresca una sola vez si IGDB responde 401 o 403, o si un 2xx trae un objeto con `message` (error de autenticación disfrazado).

## Vistas

Un único `resources/js/pages/media/Index.tsx` con cuatro modos persistidos en `localStorage` (`MediaViewMode`), por defecto **Consola**:

| Modo | Componente | Uso |
|---|---|---|
| Consola | `views/ConsoleView.tsx` | Estanterías horizontales, una por estado, con **En curso siempre primero** (En curso, En la fila, Terminadas, Abandonadas) y las vacías omitidas. |
| Cuadrícula | `views/GridView.tsx` | Pared de posters, 2 columnas en móvil hasta 6 en pantallas anchas. |
| Estantería | `views/ShelfView.tsx` | Rail horizontal con snap y posters grandes con reflejo. |
| Lista | `views/ListView.tsx` | Filas compactas con título, creador, estado y rating. |

Filtros: pestañas por tipo, chips de estado, favoritos y búsqueda en la biblioteca (`title`, `creator`, `review_text`) con 300 ms de debounce y round-trip al servidor. El hero aparece solo cuando no hay filtros activos y hay al menos una obra, y muestra la última `in_progress`. El detalle abre en un sheet lateral (`MediaDetailSheet`) con rating, progreso y editor de reseña; el alta usa `AddMediaDialog` (búsqueda remota + fallback manual).

## Reseñas

- `review` guarda el documento **Yoopta v4** serializado como JSON (se reutiliza `components/freelance/YooptaEditor.tsx`). Un documento vacío se envía como `null`.
- `review_text` es la versión plana denormalizada: `MediaEntry::booted()` la recalcula en cada guardado con `YooptaText::toText()` cuando `review` cambia. Sirve para el snippet (`reviewExcerpt`) y para la búsqueda en la biblioteca.
- No editar `review_text` a mano: se deriva de `review` y no es fillable.

## Variables de entorno

| Variable | Default | Dónde obtenerla |
|---|---|---|
| `TMDB_API_KEY` | — | <https://www.themoviedb.org/settings/api> (API key v3) |
| `TMDB_LANGUAGE` | `es-AR` | — |
| `IGDB_CLIENT_ID` | — | <https://api-docs.igdb.com/#account-creation> (app de Twitch) |
| `IGDB_CLIENT_SECRET` | — | Igual que arriba |
| `MEDIA_CACHE_TTL` | `21600` | Segundos de caché de búsquedas |
| `MEDIA_HTTP_TIMEOUT` | `6` | Segundos por request |
| `MEDIA_USER_AGENT` | `MegalomaniacMedia/1.0 (https://megalomaniac.tikkix2.space)` | MusicBrainz exige un User-Agent identificable con URL/contacto; sin esto responde 503 |

Sin `TMDB_API_KEY` las películas no devuelven resultados; sin las credenciales de IGDB, los juegos tampoco. El resto de fuentes funciona sin claves. La búsqueda manual sigue disponible siempre.

## Backlog

**Fase 2:** sesiones de rewatch/re-read (`media_sessions`), tags + pivote, notas por episodio/capítulo, `+1` rápido en tarjetas, autosave de reseña, caché local de portadas (Spatie Medialibrary), paginación/infinite scroll.

**Fase 3:** import de listas públicas de AniList, juegos de Steam, CSV de Goodreads y escuchas de ListenBrainz; dashboard de estadísticas (títulos, horas, páginas, episodios, distribución de ratings/géneros); recap anual; export CSV/JSON; recomendaciones con el módulo de chat/IA.
