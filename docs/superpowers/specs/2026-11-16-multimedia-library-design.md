# Multimedia — biblioteca personal (diseño)

**Fecha:** 2026-11-16
**Estado:** aprobado; Fase 1 implementada (plan `2026-11-16-multimedia-library`) y Fase 2 implementada y verificada (plan `/home/defaultuser/.opencode/plan/2026-11-18-multimedia-f2.md`). Fase 3 pendiente.

## Intención

Una sola biblioteca para películas, álbumes, libros, mangas, animes y juegos. La obra se busca en una base pública, se importa con su metadata y desde ahí vive en la biblioteca con el estado, el progreso, la puntuación, la reseña y el favorito del usuario.

La importación es el atajo, no una obligación: cualquier obra puede cargarse a mano y el seguimiento funciona igual. La reseña es un documento Notion-style (Yoopta), no un campo de texto plano.

No es un catálogo social ni un tracker con gamificación: es una biblioteca personal, privada, con una vista que se siente como una consola.

## Objetivos

- Una fila por obra: estado, progreso, rating, reseña y favorito viven en la misma tabla. Las tablas hijas (sesiones, tags y notas) son historia o clasificación, no columnas por tipo.
- Importar desde TMDB, MusicBrainz + Cover Art Archive, Open Library, AniList e IGDB mediante búsqueda remota + autocompletado.
- Progreso genérico y comparable entre tipos (`current` / `total` / unidad), sin columnas por tipo.
- Reseña estilo Notion reutilizando `resources/js/components/freelance/YooptaEditor.tsx`, con texto plano denormalizado para snippets y búsqueda.
- Cuatro modos de lectura de la biblioteca (Consola por defecto, Cuadrícula, Estantería, Lista) con el modo recordado entre visitas.
- Fallar suave: una fuente caída, lenta o malformada nunca rompe la búsqueda ni el alta.
- Reutilizar los patrones existentes de la app: Ember, Inertia, Wayfinder, Pest, Form Requests, enums PHP.

## No objetivos

- Estadísticas, recap anual, export o recomendaciones con IA (Fase 3).
- Import masivo de listas (AniList, Steam, Goodreads, ListenBrainz) — Fase 3.
- Funcionalidad social: compartir, comentar, seguir a otros usuarios.
- Sincronización bidireccional con las fuentes: se importa una vez y la fila es del usuario.
- IMDb como fuente directa: no tiene API pública gratuita; TMDB cubre la metadata de películas.
- Navegación espacial/gamepad o foco tipo consola real: la navegación es ratón/touch estática.

## Anti-objetivos

- Una tabla por tipo de medio (`movies`, `books`, …) con lógica duplicada.
- Guardar la reseña como HTML o Markdown cuando ya existe Yoopta v4 en el proyecto.
- Un 500 cuando una API externa responde 429 o devuelve basura.
- Dependencias nuevas de Composer o npm para resolver algo que la app ya tiene.

## Restricciones

- Laravel 12, PHP 8.4, Inertia v2, React 19, TypeScript, Tailwind v4, Wayfinder, Pest 4, PostgreSQL en producción.
- Sin dependencias PHP ni JS nuevas: Yoopta v4 y las primitivas de UI ya están instaladas.
- Tokens Ember (`bg-background`, `bg-card`, `border-border`, `text-muted-foreground`, `bg-primary`); sin hex nuevos.
- UI en castellano (Argentina); identificadores de código y tests en inglés.
- Backend: `casts()` en el modelo, Form Requests, sin `DB::`, rutas nombradas, enums en `app/Media/Enums`.
- `media_entries.user_id` se filtra en cada consulta; el route binding devuelve 404 para filas ajenas.
- Tests con el `sqlite :memory:` de `phpunit.xml`; nunca contra la base de producción.
- `review_text` es derivado: no es fillable y no se edita a mano.

## Tipos, estados, fuentes y unidades

Cuatro enums de dominio PHP backed por string, en `app/Media/Enums`, con `values()` primero y `label()` en castellano. `MediaView` (quinto enum, `console|grid|shelf|list`) elige el payload del index y define `PER_PAGE = 60` y `SHELF_LIMIT = 12`.

### Tipos (`MediaType`)

| Valor | Label | Fuente primaria | Unidad por defecto |
|---|---|---|---|
| `movie` | Película | `tmdb` | `views` |
| `album` | Álbum | `musicbrainz` | `tracks` |
| `book` | Libro | `openlibrary` | `pages` |
| `manga` | Manga | `anilist` | `chapters` |
| `anime` | Anime | `anilist` | `episodes` |
| `game` | Juego | `igdb` | `hours` |

Orden canónico: `movie, album, book, manga, anime, game`.

### Estados (`MediaStatus`)

| Valor | Label |
|---|---|
| `pending` | Pendiente |
| `in_progress` | En curso |
| `completed` | Terminada |
| `dropped` | Abandonada |

Orden canónico: `pending, in_progress, completed, dropped`. Es el orden de los chips de estado. La vista Consola no lo sigue: sus estanterías ponen «En curso» primero (`in_progress, pending, completed, dropped`) y omiten las vacías, para que lo que se está viendo ahora quede arriba.

### Fuentes (`MediaSource`)

| Valor | Label | URL externa |
|---|---|---|
| `tmdb` | TMDB | `https://www.themoviedb.org/movie/{id}` |
| `musicbrainz` | MusicBrainz | `https://musicbrainz.org/release-group/{id}` |
| `openlibrary` | OpenLibrary | `https://openlibrary.org/works/{id}` |
| `anilist` | AniList | `https://anilist.co/anime/{id}` o `/manga/{id}` según el tipo |
| `igdb` | IGDB | — (se usa `metadata.slug` en la UI) |
| `manual` | Manual | — |

Orden canónico: `tmdb, musicbrainz, openlibrary, anilist, igdb, manual`. `externalUrl()` devuelve `null` cuando el id es `null`, la fuente es `manual` o la fuente es `igdb`.

### Unidades de progreso (`ProgressUnit`)

| Valor | Label |
|---|---|
| `views` | vistas |
| `tracks` | pistas |
| `pages` | páginas |
| `chapters` | capítulos |
| `episodes` | episodios |
| `hours` | horas |

Orden canónico: `views, tracks, pages, chapters, episodes, hours`.

## Modelo de datos

Cinco tablas: `media_entries` (la obra y su seguimiento), `media_sessions` (ciclos terminados), `media_tags` + `media_entry_tag` (clasificación por usuario) y `media_progress_notes` (notas por unidad).

### `media_entries` (modelo `App\Models\MediaEntry`)

| Grupo | Columnas |
|---|---|
| Identidad | `id`, `user_id` (FK `users`, cascade), `type` string(20) indexado, `title` string, `original_title` string nullable, `year` unsignedSmallInteger nullable, `creator` string nullable, `synopsis` text nullable, `cover_url` string(2048) nullable, `cover_path` string(512) nullable, `genres` json nullable, `metadata` json nullable |
| Origen | `external_source` string(20), `external_id` string(128) nullable |
| Seguimiento | `status` string(20) default `pending`, `rating` decimal(3,1) nullable, `review` json nullable, `review_text` text nullable, `favorite` boolean default `false`, `progress_current` unsignedInteger default `0`, `progress_total` unsignedInteger nullable, `progress_unit` string(20) nullable, `started_at` date nullable, `finished_at` date nullable |
| Auditoría | `created_at`, `updated_at` |

Índices: `type`, `(user_id, type, status)` y el único `(user_id, external_source, external_id)` llamado `media_entries_external_unique`.

### `media_sessions` (modelo `App\Models\MediaSession`)

`id`, `media_entry_id` (FK cascade), `started_at`/`finished_at` date nullable, `rating` decimal(3,1) nullable, `review` json nullable, `review_text` text nullable, `progress_total` unsignedInteger nullable, `progress_unit` string(20) nullable, timestamps. Índice `(media_entry_id, created_at)`. La propiedad se hereda de la entrada: no tiene `user_id`.

### `media_tags` (modelo `App\Models\MediaTag`) y `media_entry_tag`

`media_tags`: `id`, `user_id` (FK cascade), `name` string(40), timestamps, único `(user_id, name)`. Los tags son del **usuario**, no de la obra: se comparten entre sus entradas y nunca cruzan bibliotecas. `media_entry_tag` es el pivote (`media_entry_id`, `media_tag_id`, timestamps, PK compuesta, ambos FK cascade).

### `media_progress_notes` (modelo `App\Models\MediaProgressNote`)

`id`, `media_entry_id` (FK cascade), `unit_index` unsignedInteger, `body` text, timestamps, único `(media_entry_id, unit_index)`. `unit_index` es una posición 1-based (episodio/capítulo/página), no un id de fila.

Reglas del modelo:

- Casts en `casts()`: `type`, `external_source`, `status`, `progress_unit` a sus enums; `genres`, `metadata`, `review` a array; `rating` a `decimal:1`; `favorite` a boolean; `year`, `progress_*` a integer; fechas a `date:Y-m-d`.
- `scopeForUser(User|int $user)` es el filtro de propiedad obligatorio.
- `progressPercent()`: `0` si el total es `null` o `0`; si no `min(100, round(current / total * 100))`.
- `reviewExcerpt(int $limit = 160)`: `Str::limit(review_text)`, `null` cuando el texto está vacío.
- `saving`: si `review` está dirty, `review_text = YooptaText::toText(review)` y `null` cuando el resultado es vacío. La misma regla corre en `MediaSession`.
- `tags()` (belongsToMany ordenada por nombre), `sessions()` (hasMany, creadas más recientes primero) y `notes()` (hasMany por `unit_index`). `sessionCount()` prefiere `sessions_count` de `withCount`, luego la relación cargada y solo al final consulta.
- `cover_path` es interno: no es fillable; lo escribe el job de portadas y el observer lo limpia al quitar la URL.
- `creator` es el rol que corresponda a cada tipo: director (película), artista (álbum), autor (libro), estudio (anime), desarrollador (juego).
- `metadata` guarda extras del origen: `runtime` (TMDB), `platforms`/`slug` (IGDB), etc. No se muestra en la biblioteca, sólo en el detalle.

Los ids externos `null` no colisionan entre sí: dos filas manuales con el mismo título son válidas.

## Importación y escritura

1. El diálogo de alta consulta `GET /multimedia/buscar?type=&q=` (mínimo 2 caracteres, 30 req/min) y recibe `{ candidates, failed_sources }`.
2. Elegir un candidato o pasar a "Cargar a mano" y completar el formulario manual.
3. `POST /multimedia` con `return_to` opcional (la URL de la biblioteca con filtros, restringida a `/multimedia/?...` para no ser un open redirect).
4. Validación (`StoreMediaEntryRequest`): coherencia tipo/fuente y unicidad por usuario en `after()`; truncado de cadenas del proveedor y `review: []` → `null` en `prepareForValidation()`.
5. `MediaEntryController::enrich()` consulta `MediaSourceManager::lookup()` para un candidato remoto y completa **sólo los campos ausentes**; lo enviado por el usuario siempre gana. Si el lookup falla, se guarda el payload enviado.
6. `MediaEntryService::create()` aplica defaults y fechas derivadas, y guarda.

Validación de alta:

| Campo | Regla |
|---|---|
| `type` | requerido, `Rule::enum(MediaType::class)` |
| `external_source` | requerido, `Rule::enum(MediaSource::class)` |
| `external_id` | nullable, string 128; obligatorio si la fuente no es manual; prohibido si es manual |
| `title` / `original_title` / `creator` | `title` requerido ≤255; el resto nullable ≤255; se recortan a 255 antes de validar |
| `year` | nullable, integer **1–2100** |
| `synopsis` | nullable, ≤20000 |
| `cover_url` | nullable, url, ≤2048 |
| `genres` | nullable, array ≤20, cada string ≤60 |
| `metadata` | nullable, array |
| `status` | nullable, enum |
| `rating` | nullable, numeric 0–10 |
| `review` | nullable, array |
| `favorite` | nullable, boolean |
| `progress_current` / `progress_total` | nullable, integer ≥0 |
| `progress_unit` | nullable, enum |
| `return_to` | nullable, ≤2048, regex `^/multimedia/?(\?[^\r\n]*)?$` |

Coherencia tipo/fuente: una fuente externa debe ser la `primarySource()` del tipo (un libro no puede traer un id de TMDB), una fuente externa exige `external_id`, una fila manual no puede tenerlo, y `(user_id, external_source, external_id)` no puede repetirse (error de validación en `external_id`, nunca un 500).

Defaults de `create()`: `status` → `pending`; `progress_unit` → `type->progressUnit()`; `progress_total` → `1` para películas cuando falta; `progress_current` → `0` recortado a `[0, total]`; `favorite` → `false`; `started_at`/`finished_at` según el estado resultante.

## Adaptadores

Todos implementan `App\Media\Contracts\MediaProvider` (`source()`, `supports(MediaType)`, `search(MediaType, string)`, `lookup(MediaType, string)`) y devuelven `MediaCandidate` normalizados (snake_case en `toArray()`: `external_id`, `original_title`, `cover_url`, `total_units`, `progress_unit`). `MediaServiceProvider` los etiqueta como `media.providers`; el manager se construye desde esa etiqueta.

| Tipo | Fuente | Clase | Endpoints | Notas de mapeo | Credenciales |
|---|---|---|---|---|---|
| Película | TMDB | `TmdbSource` | `api.themoviedb.org/3/search/movie` (`api_key`, `query`, `language`, `include_adult=false`); `/movie/{id}?append_to_response=credits` | portada `image.tmdb.org/t/p/w500/{path}`; año desde `release_date`; director = primer `credits.crew` con `job=Director`; `metadata.runtime` | `TMDB_API_KEY` |
| Álbum | MusicBrainz + Cover Art Archive | `MusicBrainzSource` | `musicbrainz.org/ws/2/release-group/` con `query=releasegroup:"…" AND primarytype:album`, `fmt=json`, `limit=10`; lookup con `inc=artist-credits` | portada `coverartarchive.org/release-group/{mbid}/front-250`; artista desde `artist-credit[0].name`; `total_units` queda `null` (el release-group no trae cantidad de pistas) | Ninguna; `User-Agent` obligatorio |
| Libro | Open Library | `OpenLibrarySource` | `openlibrary.org/search.json` con `q`, `limit=10`, `fields=key,title,author_name,first_publish_year,cover_i,number_of_pages_median,subject`; `/works/{id}.json` | `external_id` = key sin `/works/`; portada `covers.openlibrary.org/b/id/{cover_i}-L.jpg`; `total_units` = páginas medianas; géneros ≤20×60 | Ninguna |
| Anime / Manga | AniList | `AniListSource` | GraphQL `graphql.anilist.co`, `Page(perPage: 10)` con `media(search, type: ANIME\|MANGA)`; lookup `Media(id, type)` | `title` inglés → romaji → nativo; `original_title` romaji; sinopsis con `strip_tags` + `html_entity_decode`; total = `episodes`/`chapters`; estudio principal | Ninguna |
| Juego | IGDB | `IgdbSource` | token `id.twitch.tv/oauth2/token` (client credentials) + `POST api.igdb.com/v4/games` (Apicalypse) | portada `images.igdb.com/igdb/image/upload/t_cover_big/{image_id}.jpg`; año desde `first_release_date` unix; `creator` = compañía `developer`; `metadata.platforms`; `externalUrl` `null` | `IGDB_CLIENT_ID`, `IGDB_CLIENT_SECRET` |
| Cualquiera | `manual` | — | Ninguno (no toca la red) | Búsqueda y lookup devuelven vacío/`null` | — |

Detalles de los adaptadores:

- TMDB, IGDB y MusicBrainz exigen una clave/User-Agent; sin ellos devuelven `[]`/`null` sin hacer requests.
- IGDB escapa barras invertidas y comillas y envuelve el término entre comillas para no permitir inyección Apicalypse. El token se cachea ~50 días y se refresca una sola vez si IGDB responde 401/403 o un 2xx con `message` de autenticación.
- MusicBrainz filtra en cliente los `primary-type` que no son álbum, pero conserva filas sin tipo primario.
- AniList usa `isAdult: false` en búsqueda y lookup.
- Todos los adaptadores respetan `config('media.http.timeout')` y `acceptJson()`/equivalente.

### IMDb

IMDb **no se usa directamente**: no tiene API pública gratuita. TMDB cubre la metadata de películas.

## Manager, fallos y caché

`MediaSourceManager` recibe el iterable de proveedores por constructor (tag `media.providers`), filtra por `supports($type)` y, si se pide, por fuente, y hace fan-out.

Aislamiento de fallos (regla dura):

- Cada llamada a un proveedor va en `try/catch (Throwable)`; una excepción se convierte en una entrada de `failedSources` con el `label()` de la fuente, única y sin re-lanzar.
- `lookup()` devuelve `null` ante cualquier fallo.
- Un adapter devuelve `[]` (búsqueda) o `null` (lookup) para respuestas no-2xx —incluido **429**— y para payloads inválidos. Sólo una excepción de transporte (timeout, conexión, DNS) escapa del adapter y llega a `failed_sources`.
- El endpoint responde **200** con `failed_sources` poblado; el diálogo muestra "TMDB no respondió; podés cargarla a mano".

Caché:

- Búsquedas: clave `media:search:{source}:{type}:{sha1(query)}`, TTL `config('media.cache_ttl')` (`MEDIA_CACHE_TTL`, default **21600 s = 6 h**). Se guardan filas de `MediaCandidate::toArray()` y se rehidratan con `fromArray()`.
- Los resultados **vacíos no se cachean**: una API key ausente o una caída no debe convertirse en un fallo silencioso durante todo el TTL. Una entrada vacía heredada de una versión anterior se trata como miss.
- Una fila de caché corrupta (forma vieja del DTO) borra la clave y se reintenta en vivo.
- Token IGDB: `media:igdb:token`, ~50 días, con la invalidación/retry descripta arriba.

## Contrato HTTP

Prefijo `/multimedia`, middleware `auth` + `verified`, nombres `media.*`. `buscar` se registra antes de cualquier `{mediaEntry}` para que la búsqueda nunca se interprete como un id.

| Ruta | Método | Nombre | Respuesta |
|---|---|---|---|
| `/multimedia` | GET | `media.index` | Inertia `media/Index`; `?view=` cambia el payload |
| `/multimedia` | POST | `media.store` | redirect a `return_to` o `media.index`, flash `success` |
| `/multimedia/buscar?type=&q=` | GET | `media.search` | JSON `{ candidates, failed_sources }`, `throttle:30,1`, 422 si falta `q`, mide <2 o el tipo es inválido |
| `/multimedia/{mediaEntry}/cover` | GET | `media.cover` | stream de la portada local (`Cache-Control: private, max-age=86400`), 302 al `cover_url` remoto o 404 |
| `/multimedia/{mediaEntry}` | GET | `media.show` | JSON de detalle con `sessions[]` y `notes[]` |
| `/multimedia/{mediaEntry}` | PATCH | `media.update` | redirect back, flash `success` |
| `/multimedia/{mediaEntry}/review` | PATCH | `media.review` | JSON `{ review_text, review_excerpt, updated_at }`; `review` present y `object|null` |
| `/multimedia/{mediaEntry}` | DELETE | `media.destroy` | redirect a `media.index`, flash `success` |
| `/multimedia/{mediaEntry}/progreso` | POST | `media.progress` | redirect back, flash `success`; `current` integer ≥0, se recorta al total |
| `/multimedia/{mediaEntry}/repetir` | POST | `media.repeat` | redirect back, flash `success`; 422 en `status` si la obra no está terminada; sin body |
| `/multimedia/{mediaEntry}/notas` | POST | `media.notes.store` | redirect back; `{ unit_index ≥1, body ≤2000 }`, upsert por unidad |
| `/multimedia/{mediaEntry}/notas/{unit}` | DELETE | `media.notes.destroy` | redirect back; `{unit}` numérico, idempotente |

El binding de `{mediaEntry}` filtra por `user_id` del usuario autenticado y hace `firstOrFail()`: un id ajeno es **404** (también en `cover` y en las notas). Un invitado es redirigido a `/login` por el middleware.

### Props de `media.index`

- `view`: `console|grid|shelf|list`; un valor desconocido cae a `console`.
- `entries`: merge prop con una página de **60** summaries (`updated_at` desc, `id` desc) en las vistas paginadas; `[]` en consola.
- `pagination`: `{ current_page, last_page, next_page, total, per_page }`; `null` en consola.
- `shelves`: en consola, `{ pending, in_progress, completed, dropped }` con `{ items, total }`; `items` máximo **12**, `total` es el conteo filtrado de ese estado; `null` en las vistas paginadas.
- `hero`: summary de la fila `in_progress` más recientemente actualizada, o `null`; ignora filtros.
- `counts`: `{ total, by_type, by_status }` sobre **toda** la biblioteca, ignorando filtros y con `0` para cada caso del enum.
- `filters`: `{ q, type, status, favorite, tag }` normalizados (valores inválidos se ignoran; un query param repetido no rompe la página).
- `options`: `{ types: [{value,label}], statuses: [{value,label}], tags: [{id,name,count}] }`; los tags sin obras se omiten y su `count` es global.

Parámetros del index: `q`, `type`, `status`, `favorite`, `tag`, `view` y `page`. `page` se resuelve con el paginador de Laravel: entero ≥1; cualquier otro valor cae a **1**. Los links del paginador conservan los filtros (`withQueryString`).

### Summary vs. detalle

`MediaEntryResource::summary()` — usado por `entries`, `hero` y las estanterías:

`id, type, type_label, title, year, creator, cover_url, status, status_label, rating (number|null), progress_current, progress_total, progress_unit, unit_label, progress_percent, favorite, tags: [{id,name}], session_count, review_excerpt, external_source, external_source_label, updated_at`

`cover_url` es `route('media.cover')` cuando hay `cover_path` y, si no, la URL remota importada. El summary **no** incluye `review`: la lista sólo lleva el extracto.

`MediaEntryResource::toArray()` agrega:

`tag_ids`, `review` (documento Yoopta completo), `original_title`, `synopsis`, `genres`, `metadata`, `external_id`, `external_url`, `started_at`, `finished_at`, `created_at`, `sessions[]` y `notes[]`.

- `sessions[]`: `{ id, started_at, finished_at, rating, review_text, progress_total, unit_label, created_at }`, creadas más recientes primero.
- `notes[]`: `{ id, unit_index, body, updated_at }`, por unidad ascendente.

`external_url` sale de `MediaSource::externalUrl()` salvo IGDB, que arma `https://www.igdb.com/games/{metadata.slug}` cuando el slug existe. `rating` se castea a `float|null` para que TypeScript reciba un número (el cast `decimal` de Eloquent devuelve string).

Filtros del index: `type`, `status`, `favorite=1`, `tag={id}` y `q` que busca en `title`, `creator` y `review_text` (con `%` y `_` escapados como literales).

### Mutaciones de Fase 2

- **Repetir** (`media.repeat`): snapshot de `started_at`, `finished_at`, `rating`, `review` (y su `review_text` derivado), `progress_total` y `progress_unit` en `media_sessions`; la entrada pasa a `in_progress`, `progress_current = 0`, `started_at = today`, `rating`/`review` a `null`, conservando total y unidad. Solo una obra `completed` puede repetir; un segundo intento antes de terminar el ciclo nuevo es 422.
- **Autosave** (`media.review`): escribe solo `review` y devuelve las tres claves derivadas. `review: []` se normaliza a `null` y `present` exige la clave.
- **Notas**: `unit_index` es una posición 1-based sin tope contra el total; `body` se guarda con trim y va de 1 a 2000 caracteres. El upsert por `(entry, unit_index)` reemplaza el texto y el delete de una unidad sin nota es no-op. Solo `anime`, `manga` y `book` aceptan notas (422 en `unit_index` para el resto); `{unit}` no numérico en la ruta es 404.
- **Tags**: el payload manda nombres (`tags: string[]`, ≤20 de ≤40, sin nombres solo numéricos); se normalizan (trim, espacios colapsados, minúsculas, dedupe) y se resuelven por usuario, nunca por id. `PATCH` con `tags` reemplaza la lista completa; `[]` o `null` limpian; omitirlo no toca nada.

## Reglas de estado y progreso

`MediaEntryService` es el único dueño de las transiciones.

Al aplicar un `status` explícito:

| Estado | Fechas |
|---|---|
| `pending` | `started_at` y `finished_at` a `null` |
| `in_progress` | `started_at ??= today()`; `finished_at = null` (reanudar limpia un fin viejo) |
| `completed` | `finished_at ??= today()`; conserva el `started_at` que ya hubiera |
| `dropped` | `finished_at = null`; conserva `started_at` (se consumió parte) |

Al setear progreso rápido (`setProgress`):

- `current` se recorta a `[0, total]` cuando `total > 0`; si `total` es `null` sólo se aplica el piso 0.
- `current = 0` → `pending`, ambas fechas `null`.
- `0 < current < total` → `in_progress`, `started_at ??= today()`, `finished_at = null`.
- `current >= total > 0` → `completed`, `started_at ??= today()`, `finished_at ??= today()`.
- `total` `null` o `0` **nunca** marca terminada: con `current > 0` queda `in_progress`.

Actualización parcial (`PATCH`): todas las reglas son `sometimes`, así que sólo se tocan las claves presentes. Un `null` explícito sólo limpia los campos nullable (`rating`, `review`, `progress_total`, `original_title`, `year`, `creator`, `synopsis`, `cover_url`, `genres`, `tags`); en cambio `title`, `status`, `favorite`, `progress_current` y `progress_unit` rechazan `null` con 422 (`status` y `progress_unit` son `required`; los otros tres lo rechazan por su tipo). `type`, `external_source` y `external_id` no se aceptan en el update: reimportar rompería el único por usuario y cambiar el tipo invalidaría la metadata. Si cambia el total, el actual se re-recorta.

Repetición (`repeat`): transacción que exige `completed`, guarda el snapshot del ciclo en `media_sessions` y reinicia la entrada como se describe en "Mutaciones de Fase 2". El total y la unidad se conservan; rating y reseña se limpian porque pertenecen al ciclo cerrado.

## UI

Una sola área en el sidebar: clave `media`, título "Multimedia", icono `Gamepad2`, `href=/multimedia`, grupo "Biblioteca". Una sola página, `resources/js/pages/media/Index.tsx`.

- **Hero:** sólo cuando no hay filtros activos y existe una obra `in_progress`. Dos paneles: portada desenfocada como fondo, eyebrow tipo/estado, título, pills de año/creador/fuente, barra de progreso y "Continuar"; a la derecha el extracto de la reseña y el rating. Sin hero, no se renderiza nada.
- **Pestañas por tipo** con contadores de `counts.by_type`; **chips de estado**, favoritos, **filtro por tag** con contador y **búsqueda local** (300 ms de debounce) que hacen round-trip al servidor con `router.get` y `only: ['view','counts','filters','options','hero', 'shelves' | 'entries','pagination']` conservando estado y scroll.
- **Cuatro modos** persistidos en `localStorage` bajo `media-view` y enviados como `?view=` (el payload depende de la vista), default `console`:

| Modo | Componente | Forma |
|---|---|---|
| Consola | `views/ConsoleView.tsx` | Estanterías horizontales con snap, una por estado (En curso primero, En la fila, Terminadas, Abandonadas), máximo 12 por estantería, las vacías omitidas y "Ver todas" cuando hay más que el preview. |
| Cuadrícula | `views/GridView.tsx` | Pared de posters: 2 columnas en móvil, 6 en pantallas anchas. |
| Estantería | `views/ShelfView.tsx` | Rail horizontal con snap y posters grandes con caption y sombra/reflejo. |
| Lista | `views/ListView.tsx` | Filas compactas: miniatura, título/creador, tipo, estado, progreso, rating, fuente; colapsa a dos columnas en móvil. |

- **Paginación:** las vistas paginadas pintan 60 summaries y un footer "Cargar más" que pide `page + 1` con `only: ['entries','pagination']`, sin `reset` (Inertia los mergea) y con `preserveUrl`; el cliente deduplica por id y muestra "N de M obras". En la última página el botón desaparece y queda la línea de total. Cambiar filtros o vista reemplaza la lista.
- **`+1` rápido:** las tarjetas y las filas de lista llevan un chip `+1` que manda `current + 1` a `media.progress`; se deshabilita por obra mientras la request está en vuelo, la recarga parcial trae solo las props que la vista pinta (`shelves`/`counts`/`hero` o `entries`/`pagination`/`counts`/`hero`), `entries` se resetea para evitar duplicados y el foco vuelve a la tarjeta (o al título si cambió de estantería). Un `aria-live` anuncia el resultado.
- **Detalle** (`MediaDetailSheet`): sheet lateral que hace `fetch` del JSON de `media.show` con `AbortController`, muestra skeleton, panel de error con reintento y luego las secciones: portada/título/año/creador/fuente con link externo (`target=_blank`, `rel=noreferrer`), control de estado segmentado, progreso (−/+, input, `/ total unidad`, barra), rating 0–10 en pasos de 0.1 con botón de limpiar y estrellas, editor de tags (chips, nombres), reseña con `YooptaEditor`, historial de ciclos con "Volver a ver/leer" (visible solo si está terminada), notas por unidad, toggle de favorito y borrado con confirmación. Guarda con `PATCH` y refresca la página; el borrado cierra el sheet.
- **Autosave de reseña:** el editor persiste sola la reseña cada 900 ms de inactividad contra `PATCH .../review`; el footer muestra pendiente/guardando/guardado/error. Un guardado explícito, "Repetir" o el borrado invalidan lo pendiente y ninguna respuesta vieja pisa la línea base.
- **Alta** (`AddMediaDialog`): dos pasos, búsqueda remota y formulario manual. Debounce 350 ms, aborta la request anterior, ignora queries de menos de 2 caracteres, muestra portada/título/año/creador/fuente y "Añadir", y una línea de advertencia cuando hay `failed_sources`. El alta manda el candidato (o el formulario manual con `external_source: manual`) y `return_to`.
- **Portadas:** las tarjetas usan `summary.cover_url`, que apunta a `media.cover` cuando hay archivo local y a la URL remota si no; la ruta sirve la imagen cacheada y cae al remoto o a 404 sin romper el `<img>`.
- **Estados vacíos:** biblioteca vacía y filtros sin resultados tienen copias distintas y un CTA para abrir el alta.
- **Movimiento:** `tw-animate-css` (fade/slide), stagger máximo de 12 tarjetas, hover `-translate-y-1` en posters y transición de la barra de progreso. Todo elemento animado lleva `motion-reduce:animate-none` / `motion-reduce:transition-none`; no se animan propiedades de layout.
- **Accesibilidad:** las tarjetas son `<button>` con `aria-label` que incluye título, progreso y rating; las barras usan `role="progressbar"` con `aria-valuenow/min/max`; el switcher de vistas usa `aria-pressed`; foco visible en todo control; el texto del hero es legible por lector de pantalla.
- **Responsive:** sidebar oculto en móvil (shell existente), contenido con padding 16 px, pestañas scrollables sin scrollbar visible, sheet full width en móvil y diálogo con `max-h-[92dvh]` y scroll.

Todo el color sale de tokens Ember; no hay hex nuevos.

## Reseñas: formato Yoopta

- `review` guarda el documento **Yoopta v4** serializado como JSON: un mapa de bloques por id, donde cada bloque tiene `id`, `type` (Paragraph, HeadingOne, Callout, …), `value` con los elementos (`value[].children[].text`) y `meta` (con `order`). Se reutiliza el editor existente `components/freelance/YooptaEditor.tsx`; un documento vacío se envía como `null`.
- `review_text` es la versión plana denormalizada y se recalcula en `saving` cuando `review` está dirty, usando `YooptaText::toText()`. Ese helper acepta string plano, la lista de bloques legacy y el mapa v4, ordena por `meta.order`, lee `value[].children[].text` y también `children[].text`, quita tags HTML, colapsa espacios y devuelve `''` cuando no hay texto.
- `review_text` alimenta `reviewExcerpt()` (160 caracteres) y la búsqueda de la biblioteca. No es fillable ni se edita a mano.
- El summary de la lista nunca incluye `review`; el documento completo sólo viaja en el detalle.
- Autosave: `PATCH /multimedia/{entry}/review` con `{ review }` (`present`, `object|null`, `[]` → `null`) escribe sólo la reseña y devuelve `{ review_text, review_excerpt, updated_at }`. La UI debouncea 900 ms, mantiene una request en vuelo con el valor más nuevo encolado, omite escrituras sin cambios y confirma por 2xx (no por `updated_at`). Al cerrar el sheet envía lo pendiente con `keepalive`; un guardado explícito, la repetición o el borrado invalidan lo pendiente con un contador de generación.

## Portadas locales

`media_entries.cover_path` guarda la ruta en el disco privado; el job `App\Jobs\Media\CacheMediaCover` la escribe y `GET /multimedia/{entry}/cover` (`media.cover`) la sirve.

- **Sin Spatie Medialibrary para este módulo:** se usa un job propio + disco privado + ruta. La app tiene el paquete, pero el módulo no lo necesita y evita atar el modelo a sus convenciones.
- Disparo: al crear la entrada con `cover_url` y cuando esa URL cambia (`MediaEntryObserver`, `afterCommit`). `cover_path` se escribe con `saveQuietly()` y no re-dispara. Quitar la URL borra el archivo; borrar la entrada lo elimina tras el commit. Job encolado (`ShouldQueue`, `tries = 1`): sin worker no se cachea ninguna portada nueva; las entradas con portada cacheada la siguen sirviendo y solo las que no tienen archivo local usan la URL remota.
- Guarda SSRF: cada hop (inicial y `Location`) pasa por `UrlSafety::isPublicHttpUrl()`; se rechazan loopback, link-local, RFC1918, CGNAT, multicast, reservados, `localhost`/`.local`/`.internal` y hosts que no resuelven. Los redirects se siguen a mano (máximo 3, resolviendo relativos) y solo una respuesta final **2xx** es aceptada.
- Límites y validación: `image/jpeg`, `image/png`, `image/webp` declarados y verificados con `getimagesizefromstring()` (deben coincidir); tope `MEDIA_COVER_MAX_BYTES` (5 MiB) por `Content-Length`, progreso y body; timeout `MEDIA_COVER_TIMEOUT` (15 s). Ruta `media/covers/{entry_id}.{ext}` en `MEDIA_COVER_DISK` (`local` por defecto); al cambiar la extensión se borra el archivo anterior.
- Ruta: stream desde el disco privado con `Cache-Control: private, max-age=86400`; si falta el archivo o el disco falla, 302 al `cover_url` remoto solo si es http(s); si no hay nada, 404. Un id ajeno es 404. El summary devuelve esta ruta cuando hay `cover_path`.
- Un fallo de descarga solo deja un warning: `cover_path` queda como estaba y la UI conserva la portada cacheada anterior; la URL remota solo se usa cuando la entrada no tiene archivo local.

## Fases

**Fase 1 (implementada):** enums, tabla, modelo, adaptadores, manager con caché y aislamiento, endpoints de búsqueda/alta/detalle/update/progreso/borrado, página con hero, cuatro vistas, sheet de detalle, diálogo de alta y reseña Yoopta.

**Fase 2 (implementada y verificada):** `media_sessions` con repeticiones (snapshot + reinicio, solo obras terminadas), tags + pivote con filtro y contadores, notas por unidad para anime/manga/libro, `+1` rápido en tarjetas, autosave de reseña (900 ms, endpoint JSON), caché local de portadas con job, ruta propia y guarda SSRF, y paginación server-side (60/página, merge de Inertia) con estanterías de 12 por estado. No se usó Spatie Medialibrary ni infinite scroll: job propio y botón "Cargar más".

**Fase 3 (pendiente):** import de listas públicas de AniList, juegos de Steam y playtime, CSV de Goodreads, escuchas de ListenBrainz; dashboard de estadísticas (títulos, horas, páginas, episodios, distribución de ratings y géneros); recap anual; export CSV/JSON; recomendaciones con el módulo de chat/IA existente.

## Decisiones y rulings

1. **Una tabla polimórfica, no una por tipo.** El progreso es genérico (`current`/`total`/unidad) y la reseña vive en la fila; seis tablas duplicarían reglas sin ganar nada. Costo: los campos específicos de un tipo van a `metadata`.
2. **Enums PHP backed por string, no enums de base.** Permiten `label()`, `values()`, `primarySource()` y `progressUnit()` en un solo lugar, y los tests fijan los valores.
3. **`year` acepta 1–2100** (ruling de la review del Task 6). Los libros clásicos traen años muy anteriores a 1800 y el adapter los devuelve así; aceptar 1–2100 evita un 422 de importación conocido. Costo: acepta años implausiblemente antiguos, inofensivo en una biblioteca personal. El test rechaza `year=0`.
4. **`genres` se recorta a 20 etiquetas de 60 caracteres.** Open Library y AniList devuelven listas largas; el recorte en el request y en el adapter evita un 422 por metadata que el usuario no escribió.
5. **IMDb no se usa directamente.** No hay API pública gratuita; TMDB cubre películas.
6. **Un adapter devuelve vacío/`null` para no-2xx (incluido 429) y payloads inválidos; sólo las excepciones de transporte llegan a `failed_sources`.** Un 429 es una respuesta esperable, no una excepción; propagarla convertiría el diálogo en un 500. Costo: una fuente que responde 429 se ve como "sin resultados" en vez de "no respondió".
7. **Las búsquedas vacías no se cachean.** Cachear `[]` convertiría una API key ausente o una caída en un fallo silencioso durante 6 h.
8. **IGDB no tiene URL externa derivable.** Sus URLs públicas usan slug; se guarda `metadata.slug` y la UI arma el link. `externalUrl()` queda `null` para IGDB.
9. **El binding de `{mediaEntry}` filtra por usuario y `buscar` se registra antes.** Un id ajeno es 404 (no 403: no se filtra la existencia de otras bibliotecas) y "buscar" nunca se captura como id.
10. **Update parcial real.** Sólo se copian las claves presentes; los campos de identidad no se aceptan. Así el sheet puede guardar estado o progreso sin borrar rating, reseña ni favorito, y un `null` explícito limpia los campos nullable; el título, el estado, el favorito, el progreso actual y la unidad rechazan `null`.
11. **Un total `null` o `0` nunca marca terminada.** Sin total sólo hay posición; `0 < current` es "en curso". Evita que un álbum sin cantidad de pistas se complete solo.
12. **Sin dependencias nuevas; Yoopta es la reseña.** El editor ya existe y ya se usa en freelance; agregar otro editor sería deuda.
13. **Gate de frontend = `npm run types` + `npm run build` + tests Pest de props.** No hay runner JS propio y agregarlo está fuera de alcance. Costo: una regresión visual se detecta en el smoke manual.
14. **UI en castellano (Argentina), código y tests en inglés.** Consistente con el resto de la app.
15. **`return_to` restringido a `/multimedia/?…`.** Volver a los filtros después del alta no puede convertirse en un open redirect.
16. **`review_text` derivado y no fillable.** Una sola fuente de verdad (`review`); el texto plano es un índice, no un dato editable.

Rulings de Fase 2:

17. **Repetir solo desde `completed`.** Un ciclo se cierra cuando la obra está terminada; el snapshot congela fechas, rating y reseña y la entrada conserva total/unidad para el ciclo nuevo. Costo: un ciclo mal cerrado se corrige editando, no repitiendo.
18. **Los tags se identifican por nombre, nunca por id.** Permite crear etiquetas desde el sheet sin un endpoint de tags y hace imposible adjuntar una etiqueta de otra biblioteca; el id solo se usa para filtrar. Los nombres se normalizan y los puramente numéricos se rechazan para que el payload no sea ambiguo.
19. **`tags` reemplaza la lista completa.** El draft del sheet es la fuente de verdad; `[]` o `null` limpian y omitir la clave no toca nada. La entrada y sus tags se escriben en una transacción.
20. **Notas por posición 1-based, no por id.** El upsert por `(entry, unit_index)` evita duplicados y la nota sobrevive a un cambio de total; solo los tipos con unidades direccionables (anime, manga, libro) las aceptan.
21. **Autosave en un endpoint propio que solo toca `review`.** El editor no reenvía el sheet entero ni pisa rating/estado/progreso; la respuesta trae el texto derivado y la confirmación es el 2xx, porque `updated_at` también cambia con notas y progreso.
22. **Portadas con job, disco privado y ruta propia; sin Spatie Medialibrary en este módulo.** No se expone un storage público; cada hop se valida contra SSRF, los redirects se siguen a mano y se exige 2xx + imagen real + tope de tamaño. La app ya tiene el paquete, pero atar el modelo a sus convenciones no aportaba nada aquí.
23. **Paginación server-side de 60 con merge, consola de 12 por estantería.** Evita cargar la biblioteca entera; `counts` y `hero` siguen siendo globales para que un tab no cambie de número al navegar, y el cliente deduplica por id porque un `+1` puede mover una fila entre páginas. "Cargar más" reemplaza al infinite scroll: es explícito y accesible.

## Criterios de aceptación

Los casos de la review del plan, ampliados en Fase 2:

1. **Importar dos veces la misma obra del mismo usuario** responde error de validación en `external_id`, nunca 500; dos filas manuales con el mismo título conviven porque `external_id` es `null`.
2. **Bordes de progreso** (`total` null, `total` 0, `current` negativo, `current` sobre el total): se recorta a `[0, total]`, el negativo es 422 y el estado resultante es coherente (`total` null/0 nunca completa).
3. **Updates parciales** de estado o progreso conservan rating, reseña y favorito; `rating: null` y `review: null` persisten como `null` y `review_text` se limpia.
4. **Fuente caída, rate-limited o malformada**: la búsqueda devuelve los candidatos de las fuentes sanas más `failed_sources`, con 200; el alta cae al payload enviado.
5. **Acceso ajeno o de invitado**: 404 para la fila de otro usuario en todas las rutas por obra (show/update/delete/progreso/review/repeat/portada/notas), y redirect a `/login` para invitados.
6. **Repetición**: solo una obra `completed` inicia un ciclo; el snapshot guarda fechas, rating, reseña (con `review_text`), total y unidad; la entrada queda `in_progress`, con progreso 0, total/unidad intactos y rating/reseña nulos. Un segundo `repetir` antes de terminar responde 422 y no crea filas.
7. **Tags**: nombres normalizados (trim, espacios, minúsculas, dedupe) compartidos dentro del usuario; enviar la lista reemplaza, `[]` limpia, omitir conserva; un filtro por id ajeno o malformado no rompe la página y no matchea.
8. **Notas**: el upsert reemplaza la nota de la misma unidad sin duplicar, el delete es idempotente, un tipo sin unidades responde 422, una unidad no numérica es 404 y una entrada ajena es 404.
9. **Autosave**: escribir la reseña no altera rating, estado, progreso ni favorito, y la respuesta trae exactamente texto, extracto y timestamp; un guardado explícito o una repetición invalidan lo pendiente.
10. **Portadas**: la portada cacheada se sirve desde `media.cover` con cache privada, cae al remoto si el archivo falta y a 404 si no hay ninguno; se rechazan hosts privados, cadenas de más de 3 redirects, respuestas no-2xx, tipos que no coinciden y cuerpos por encima del tope.
11. **Paginación**: 60 summaries por página con `next_page` null en la última, consola con 12 ítems por estado y su total filtrado, filtros aplicados a páginas y estanterías, `counts`/`hero` globales, `view`/`page` inválidos caen a consola/1.

## Referencias

- Plan de implementación: `/home/defaultuser/.opencode/plan/2026-11-16-multimedia-library.md` (Fase 1) y `/home/defaultuser/.opencode/plan/2026-11-18-multimedia-f2.md` (Fase 2).
- Módulo: `docs/modules/media.md`.
- Tokens: `docs/design-tokens.md`.
- Editor: `resources/js/components/freelance/YooptaEditor.tsx` y `resources/js/components/tasks/yoopta.ts`.
