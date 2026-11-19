# Módulo Multimedia

Biblioteca personal de películas, álbumes, libros, mangas, animes y juegos. Se importa la metadata desde bases públicas (búsqueda remota + autocompletado) y la fila guardada conserva lo importado más el estado, progreso, puntuación, reseña, favorito, tags, historial de repeticiones y notas por unidad del usuario.

Modelos: `MediaEntry` (tabla `media_entries`), `MediaSession`, `MediaTag` y `MediaProgressNote`.

## Enums (`app/Media/Enums`)

- `MediaType`: `movie`, `album`, `book`, `manga`, `anime`, `game`.
- `MediaSource`: `tmdb`, `musicbrainz`, `openlibrary`, `anilist`, `igdb`, `manual`.
- `MediaStatus`: `pending`, `in_progress`, `completed`, `dropped`.
- `ProgressUnit`: `views` (película), `tracks` (álbum), `pages` (libro), `chapters` (manga), `episodes` (anime), `hours` (juego).
- `MediaView`: `console` (default), `grid`, `shelf`, `list`; constantes `PER_PAGE = 60` y `SHELF_LIMIT = 12`.

Cada tipo define su fuente primaria y su unidad por defecto (`MediaType::primarySource()` / `progressUnit()`). `MediaType::supportsUnitNotes()` habilita las notas por unidad solo para `anime`, `manga` y `book`.

## Rutas

Prefijo `/multimedia`, middleware `auth` + `verified`, nombres `media.*`.

| Ruta | Método | Nombre | Descripción |
|---|---|---|---|
| `/multimedia` | GET | `media.index` | Página Inertia con la vista pedida (`view`), filtros, hero, contadores, estanterías o una página de summaries. |
| `/multimedia` | POST | `media.store` | Crea una obra desde un candidato remoto o el formulario manual. `redirect` a `return_to` o al índice, flash `success`. |
| `/multimedia/buscar?type=&q=` | GET | `media.search` | JSON `{ candidates, failed_sources }`; `throttle:30,1`. `q` 2–120. |
| `/multimedia/{mediaEntry}/cover` | GET | `media.cover` | Stream de la portada cacheada; fallback 302 al `cover_url` remoto o 404. |
| `/multimedia/{mediaEntry}` | GET | `media.show` | JSON de detalle (summary + reseña, metadata, historial, tags y notas). |
| `/multimedia/{mediaEntry}` | PATCH | `media.update` | Edición parcial: título, título original, año, creador, sinopsis, portada, géneros, estado, rating, reseña, favorito, progreso, unidad y tags. |
| `/multimedia/{mediaEntry}/review` | PATCH | `media.review` | Autosave JSON de la reseña; responde `{ review_text, review_excerpt, updated_at }`. |
| `/multimedia/{mediaEntry}` | DELETE | `media.destroy` | Borra la obra del usuario (cascada a sesiones, notas y pivote de tags). |
| `/multimedia/{mediaEntry}/progreso` | POST | `media.progress` | Avance rápido `{ current }`; clamp al total y estado derivado. |
| `/multimedia/{mediaEntry}/repetir` | POST | `media.repeat` | Cierra el ciclo actual en `media_sessions` y reinicia la obra. Sin body. |
| `/multimedia/{mediaEntry}/notas` | POST | `media.notes.store` | Upsert de la nota de una unidad: `{ unit_index, body }`. |
| `/multimedia/{mediaEntry}/notas/{unit}` | DELETE | `media.notes.destroy` | Borra la nota de una unidad; `{unit}` debe ser numérico o la ruta responde 404. |

`{mediaEntry}` se resuelve con un route binding filtrado por `user_id`: un id ajeno responde 404 en todas las rutas, incluida la portada.

### Formas de request/response

- `media.show` devuelve el summary completo más `tag_ids`, `review` (Yoopta), `original_title`, `synopsis`, `genres`, `metadata`, `external_id`, `external_url`, `started_at`, `finished_at`, `created_at`, `sessions[]` y `notes[]`.
- `sessions[]`: `{ id, started_at, finished_at, rating, review_text, progress_total, unit_label, created_at }`, ordenadas por creación descendente.
- `notes[]`: `{ id, unit_index, body, updated_at }`, ordenadas por `unit_index` ascendente.
- `media.review` acepta `review` **presente** y `object|null`; un documento vacío (`[]`) se normaliza a `null`. Responde 200 con exactamente las tres claves derivadas; no toca rating, estado, progreso ni favorito.
- `media.progress` acepta `current` entero ≥0 sin tope: el servicio recorta al `progress_total` guardado (con total `null` o `0` solo aplica el piso 0), así que pasarse de un total positivo significa "terminada" y no un 422.
- `media.notes.store` acepta `unit_index` entero ≥1 sin tope superior y `body` string ≤2000 (se le aplica trim en `prepareForValidation`; vacío = 422).
- `media.update` mantiene todas las reglas en `sometimes`: solo se copian las claves enviadas y un `null` explícito limpia únicamente los campos nullable (`rating`, `review`, `progress_total`, `original_title`, `year`, `creator`, `synopsis`, `cover_url`, `genres`, `tags`). En cambio `title`, `status`, `favorite`, `progress_current` y `progress_unit` rechazan `null` con 422: `status` y `progress_unit` son `required`, y los otros tres lo rechazan por su tipo. `type`, `external_source` y `external_id` no son editables.

## Tablas

### `media_entries` (modelo `MediaEntry`)

| Grupo | Columnas |
|---|---|
| Identidad | `id`, `user_id` (FK users, cascade), `type`, `title`, `original_title`, `year`, `creator` (director/artista/autor/estudio), `synopsis`, `cover_url` (2048), `cover_path` (512, nullable, interno), `genres` (JSON), `metadata` (JSON) |
| Origen | `external_source`, `external_id` (128, nullable) |
| Seguimiento | `status` (default `pending`), `rating` (decimal 3,1; 0–10), `review` (JSON Yoopta), `review_text` (texto plano), `favorite`, `progress_current`, `progress_total` (nullable), `progress_unit`, `started_at`, `finished_at` |
| Auditoría | `created_at`, `updated_at` |

Índices: `type`, `(user_id, type, status)` y único `(user_id, external_source, external_id)`.

Reglas de importación: el `year` acepta **1–2100** (los libros clásicos pueden traer años muy antiguos y el adapter los devuelve así); `genres` se recorta a **20 etiquetas de 60 caracteres**. `external_source` debe ser la fuente primaria del `type` (un libro no puede traer un id de TMDB), y una fuente externa exige `external_id`; una fila `manual` no puede tenerlo. Importar dos veces la misma obra del mismo usuario responde error de validación en `external_id`. `metadata` guarda extras del origen (p. ej. `runtime` de TMDB, `platforms`/`slug` de IGDB).

`cover_path` es estado interno: lo escribe el job de portadas y el observer solo lo limpia; no es fillable y ningún payload de request lo acepta.

Relaciones: `tags()` (belongsToMany, ordenada por nombre), `sessions()` (hasMany, más reciente primero), `notes()` (hasMany, por `unit_index`), `sessionCount()` (usa `sessions_count` de `withCount`, luego la relación cargada y por último una consulta).

### `media_sessions` (modelo `MediaSession`)

| Columna | Tipo |
|---|---|
| `id` | PK |
| `media_entry_id` | FK `media_entries`, cascade |
| `started_at`, `finished_at` | date nullable |
| `rating` | decimal(3,1) nullable |
| `review` | JSON nullable |
| `review_text` | text nullable (derivado en `saving`, igual que la entrada) |
| `progress_total` | unsignedInteger nullable |
| `progress_unit` | string(20) nullable |
| `created_at`, `updated_at` | timestamps |

Índice `(media_entry_id, created_at)`. El dueño es la entrada: no hay `user_id` propio, la propiedad se resuelve por el binding de la entrada.

### `media_tags` (modelo `MediaTag`)

| Columna | Tipo |
|---|---|
| `id` | PK |
| `user_id` | FK `users`, cascade |
| `name` | string(40) |
| `created_at`, `updated_at` | timestamps |

Único `(user_id, name)`. Los tags pertenecen al **usuario**, no a la entrada: dos obras del mismo usuario comparten la misma fila de tag y cada biblioteca queda aislada por `user_id`.

### `media_entry_tag` (pivote)

`media_entry_id` + `media_tag_id` (ambos FK con cascade), `created_at`/`updated_at`, PK compuesta. No hay id propio.

### `media_progress_notes` (modelo `MediaProgressNote`)

| Columna | Tipo |
|---|---|
| `id` | PK |
| `media_entry_id` | FK `media_entries`, cascade |
| `unit_index` | unsignedInteger |
| `body` | text |
| `created_at`, `updated_at` | timestamps |

Único `(media_entry_id, unit_index)`: una nota por unidad, guardar dos veces la misma unidad reemplaza el texto.

## Repeticiones (sesiones)

`MediaEntryService::repeat()` es la única vía y corre en transacción:

1. Exige `status === completed`. Si no, responde error de validación en `status` ("Solo se puede repetir una obra terminada.") y no crea nada.
2. Copia a `media_sessions`: `started_at`, `finished_at`, `rating`, `review` (con `review_text` derivado) y `progress_total` + `progress_unit`.
3. Reinicia la entrada: `status = in_progress`, `progress_current = 0`, `started_at = today`, `finished_at = null`, `rating = null`, `review = null` (el hook limpia `review_text`).
4. Conserva `progress_total` y `progress_unit`, para que el nuevo ciclo avance sin volver a cargarlos.

Un segundo `repetir` se rechaza hasta que el nuevo ciclo vuelva a estar terminado. El historial viaja en `media.show` (`sessions[]`) y el summary de la biblioteca lleva `session_count` (eager-loaded, sin N+1). En el sheet el botón "Volver a ver/leer" solo aparece cuando la obra está terminada y permanece bloqueado mientras corre la request; la sección se muestra si hay historial o si se puede repetir.

## Tags

- Viven en `media_tags` por usuario y se asocian por el pivote `media_entry_tag`.
- El payload de alta/edición manda **nombres**, nunca ids: `tags: string[]`. Al leer, los summaries y el detalle devuelven `tags: [{ id, name }]`; el detalle agrega `tag_ids` para el borrador editable.
- Normalización (request y `MediaTagService` como defensa): trim, colapso de espacios, minúsculas, descarte de vacíos y duplicados, máximo **20 nombres de 40 caracteres**.
- Un nombre compuesto solo por dígitos se rechaza (`not_regex:/^\d+$/`): confundiría un nombre con un id.
- `PATCH` con `tags` presente **reemplaza la lista completa** (`sync`); un `null` explícito o `tags: []` limpian todos; omitir la clave deja los tags intactos. La escritura de la entrada y el sync son una sola transacción.
- Filtro `?tag={id}`: se aplica con `whereHas` y `user_id` del tag, así que un id ajeno no matchea. Un valor malformado (no numérico, repetido como array, ≤0) se ignora.
- `options.tags` del index: tags del usuario **con al menos una obra**, ordenados por nombre, con `count` global (los filtros activos no cambian los contadores).

## Notas por unidad

- Solo para `anime`, `manga` y `book`; los demás tipos responden 422 en `unit_index`.
- La unidad es una **posición 1-based** (`unit_index`), nunca el id de una fila. La nota puede apuntar más allá del `progress_total` actual (no se valida contra el total).
- `POST .../notas` es un upsert por `(entry, unit_index)`; `DELETE .../notas/{unit}` es idempotente (unidad sin nota no falla) y exige un segmento numérico.
- `body` se guarda con trim y admite hasta 2000 caracteres. Los mensajes de UI usan el sustantivo del tipo/unidad ("episodio", "capítulo", "página").
- En el sheet (`MediaNotes`) las escrituras son **explícitas, sin autosave**: guardar una unidad existente reutiliza el upsert y borrar pide confirmación. El editor sigue a `progress_current` mientras no se escriba; al tipear o editar una nota de la lista queda fijado a esa unidad para que un avance de progreso en background no cambie el destino del texto.

## Autosave de reseña

- Endpoint: `PATCH /multimedia/{mediaEntry}/review` con `{ review: object|null }`.
- Solo escribe `review`; `review_text` y `review_excerpt` se derivan en el modelo. La respuesta exacta es `{ review_text, review_excerpt, updated_at }`.
- UI (`MediaDetailSheet`): debounce de **900 ms** desde la última tecla; un documento vacío se envía como `null`.
- Se omiten escrituras que no cambian nada (firma del documento ya confirmada) y se mantiene **una sola request en vuelo**: el valor más nuevo queda encolado y se envía al terminar, de modo que un undo también se persiste.
- El autosave se pausa mientras hay otra escritura del sheet en curso (guardado explícito, repetir, notas) y se invalida ante un guardado explícito, `repetir` o el borrado. Al cerrar el sheet se envía lo pendiente con `keepalive` (salvo que la entrada se esté borrando). Un contador de generación descarta respuestas viejas; el `AbortController` es best-effort.
- El estado guardado se confirma por **2xx**, no por `updated_at` (las notas y el progreso también lo mueven). El footer muestra `pending`/`saving`/`saved`/`error`; tras un error el siguiente cambio reenvía el documento completo, porque la línea base no se movió.
- El guardado explícito del sheet sigue mandando el payload completo (incluida la reseña y los tags) y no compite con el autosave.

## Portadas locales (caché)

Columna `media_entries.cover_path` + job `App\Jobs\Media\CacheMediaCover` + ruta `media.cover`. **No usa Spatie Medialibrary** (el paquete está instalado en la app para otros módulos); el módulo implementa su propio job, disco y ruta.

- Disparo (`MediaEntryObserver`, registrado con `#[ObservedBy]`): al crear la entrada con `cover_url`, y cuando `cover_url` cambia. Se despacha `afterCommit()`, así que una transacción revertida no deja descargas huérfanas. Escribir `cover_path` desde el job usa `saveQuietly()` y no re-dispara nada. Quitar el `cover_url` borra el archivo y limpia el path; borrar la entrada elimina el archivo después del commit.
- Cola: es un job de cola (`ShouldQueue`, `tries = 1`) con la conexión configurada (`QUEUE_CONNECTION=database` por defecto). Sin worker no se cachea ninguna portada nueva: las entradas sin archivo local siguen con la URL remota.
- Descarga segura:
  - Cada URL (la inicial y cada `Location`) pasa por `UrlSafety::isPublicHttpUrl()`: loopback, link-local, RFC1918, CGNAT, multicast, reservados, `localhost`/`.local`/`.internal` y hosts que no resuelven se rechazan antes de cualquier request.
  - Los redirects se siguen a mano, máximo **3**; se aceptan 301/302/303/307/308 y se resuelven contra la URL actual.
  - La respuesta final debe ser **2xx**: un 304, 404 o 500 con headers y body de imagen se rechaza.
  - `Content-Type` aceptado: `image/jpeg`, `image/png`, `image/webp` (extensión `jpg`/`png`/`webp`), y los bytes se verifican con `getimagesizefromstring()`; el tipo sniffado debe coincidir con el declarado.
  - Tope de tamaño **5 MiB** (`MEDIA_COVER_MAX_BYTES`, 5 242 880): se controla por `Content-Length`, por progreso de transferencia y otra vez sobre el body. Timeout **15 s** (`MEDIA_COVER_TIMEOUT`).
  - Destino: disco privado `MEDIA_COVER_DISK` (default `local`), ruta `media/covers/{entry_id}.{ext}`. Si cambia la extensión, se borra el archivo anterior.
  - Un fallo (URL privada, no-imagen, tamaño, HTTP, disco) solo registra un warning: `cover_path` queda como estaba. Si ya había una portada cacheada, la UI sigue sirviendo ese archivo; la URL remota solo se usa cuando la entrada no tiene ninguna portada local.
- Ruta `GET /multimedia/{entry}/cover`: si existe el archivo lo streamea desde el disco privado con `Cache-Control: private, max-age=86400`; si falta o el disco falla, redirige (302) al `cover_url` remoto solo cuando tiene esquema http(s); si no hay ninguno, 404. Un id ajeno es 404.
- `MediaEntryResource::summary()` devuelve `cover_url = route('media.cover')` cuando hay `cover_path`, y si no el `cover_url` remoto. La UI nunca arma una URL pública de storage.

## Paginación, estanterías y `+1`

El index cambia de payload según `?view=`:

- `view` inválido, vacío, en mayúsculas o repetido como array → `console`.
- `page` se lee con el resolver de Laravel: un entero ≥1; cualquier otra cosa (texto, 0, negativo, array) cae a **1**.

**Consola** (`console`): `entries: []`, `pagination: null` y `shelves: { pending, in_progress, completed, dropped }`, cada uno `{ items, total }`. `items` son hasta **12** summaries (orden `updated_at` desc, `id` desc) y `total` es el conteo filtrado de ese estado. Los totales salen de una sola query agrupada por estado; cada estantería trae solo sus filas. La UI ordena En curso primero y omite estanterías vacías; "Ver todas" (solo si hay más que el preview) cambia a `grid` con `?status=`.

**Cuadrícula, estantería y lista**: `shelves: null`, `entries` es un **merge prop** de Inertia con una página de **60** summaries (`updated_at` desc, `id` desc) y `pagination: { current_page, last_page, next_page, total, per_page }` (`next_page` es `null` en la última). "Cargar más" pide `page + 1` sin `reset`, con `only: ['entries','pagination']` y `preserveUrl`; el cliente deduplica por id (un `+1` entre páginas puede mover una fila) y conserva la última copia de los datos. Cambiar filtros o vista **reemplaza** la lista (no merge).

**Filtros** (`q`, `type`, `status`, `favorite`, `tag`) aplican igual a páginas y estanterías; `counts` y `hero` los ignoran a propósito. La búsqueda escapa `%` y `_` para que sean literales y busca en `title`, `creator` y `review_text`. `hero` es la `in_progress` más recientemente actualizada.

**`+1` rápido**: los chips de las tarjetas mandan `POST .../progreso` con `current = progress_current + 1` (el valor pintado). El servidor recorta contra el total y deriva estado/fechas. El chip se deshabilita por entrada mientras hay una request en vuelo (evita perder bumps), la recarga parcial trae solo `shelves`/`counts`/`hero` o `entries`/`pagination`/`counts`/`hero`, `entries` se resetea para no duplicar la fila movida, y el foco vuelve a la tarjeta (o al título si la tarjeta cambió de estantería/desapareció). Un `aria-live` anuncia el resultado.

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

### Caché de búsquedas

- Búsquedas: clave `media:search:{source}:{type}:{sha1(query)}`, TTL `MEDIA_CACHE_TTL` (default **21600 s = 6 h**). Los resultados vacíos no se cachean, para que una API key ausente o una caída no se convierta en un fallo silencioso durante todo el TTL.
- Token IGDB: `media:igdb:token`, ~50 días; se invalida y refresca una sola vez si IGDB responde 401 o 403, o si un 2xx trae un objeto con `message` (error de autenticación disfrazado).

## Vistas

Un único `resources/js/pages/media/Index.tsx` con cuatro modos persistidos en `localStorage` (`MediaViewMode`) y también enviados al servidor como `?view=` (el payload depende de la vista). Por defecto **Consola**:

| Modo | Componente | Uso |
|---|---|---|
| Consola | `views/ConsoleView.tsx` | Estanterías horizontales, una por estado, con **En curso siempre primero** (En curso, En la fila, Terminadas, Abandonadas), máximo 12 por estantería, "Ver todas" y las vacías omitidas. |
| Cuadrícula | `views/GridView.tsx` | Pared de posters, 2 columnas en móvil hasta 6 en pantallas anchas. |
| Estantería | `views/ShelfView.tsx` | Rail horizontal con snap y posters grandes con reflejo. |
| Lista | `views/ListView.tsx` | Filas compactas con título, creador, estado y rating. |

Filtros: pestañas por tipo, chips de estado, favoritos, filtro por tag con contador y búsqueda en la biblioteca (`title`, `creator`, `review_text`) con 300 ms de debounce y round-trip al servidor. El hero aparece solo cuando no hay filtros activos y hay una obra `in_progress`, y muestra la última `in_progress`. El detalle abre en un sheet lateral (`MediaDetailSheet`) con rating, progreso, tags, editor de reseña con autosave, historial de repeticiones, notas por unidad y borrado confirmado; el alta usa `AddMediaDialog` (búsqueda remota + fallback manual).

## Reseñas

- `review` guarda el documento **Yoopta v4** serializado como JSON (se reutiliza `components/freelance/YooptaEditor.tsx`). Un documento vacío se envía como `null`.
- `review_text` es la versión plana denormalizada: `MediaEntry::booted()` la recalcula en cada guardado con `YooptaText::toText()` cuando `review` cambia. Sirve para el snippet (`reviewExcerpt`) y para la búsqueda en la biblioteca. Las sesiones repiten la misma regla sobre su propio `review`.
- No editar `review_text` a mano: se deriva de `review` y no es fillable.
- La reseña completa solo viaja en el detalle; la lista lleva `review_excerpt`. El autosave (ver arriba) permite persistirla sin guardar el resto del sheet.

## Variables de entorno

| Variable | Default | Dónde obtenerla |
|---|---|---|
| `TMDB_API_KEY` | — | <https://www.themoviedb.org/settings/api> (API key v3) |
| `TMDB_LANGUAGE` | `es-AR` | — |
| `IGDB_CLIENT_ID` | — | <https://api-docs.igdb.com/#account-creation> (app de Twitch) |
| `IGDB_CLIENT_SECRET` | — | Igual que arriba |
| `MEDIA_CACHE_TTL` | `21600` | Segundos de caché de búsquedas |
| `MEDIA_HTTP_TIMEOUT` | `6` | Segundos por request de búsqueda/lookup |
| `MEDIA_USER_AGENT` | `MegalomaniacMedia/1.0 (https://megalomaniac.tikkix2.space)` | MusicBrainz exige un User-Agent identificable con URL/contacto; sin esto responde 503 |
| `MEDIA_COVER_DISK` | `local` | Disco de Laravel donde se guardan las portadas (privado) |
| `MEDIA_COVER_MAX_BYTES` | `5242880` | Tope de descarga por portada (5 MiB) |
| `MEDIA_COVER_TIMEOUT` | `15` | Segundos por request de portada |

Sin `TMDB_API_KEY` las películas no devuelven resultados; sin las credenciales de IGDB, los juegos tampoco. El resto de fuentes funciona sin claves. La búsqueda manual sigue disponible siempre. La caché de portadas necesita un worker de cola; sin él no se cachea ninguna portada nueva: las entradas con una portada ya cacheada la siguen sirviendo y solo las que no tienen archivo local usan la URL remota.

## Estado de las fases

**Fase 1 (completada):** enums, `media_entries`, adapters, manager con caché y aislamiento, búsqueda/alta/detalle/update/progreso/borrado, hero y las cuatro vistas.

**Fase 2 (completada y verificada):** `media_sessions` y repeticiones, tags + pivote con filtro y contadores, notas por unidad, `+1` rápido, autosave de reseña, caché local de portadas con ruta propia y guarda anti-SSRF, paginación server-side (60/página) con estanterías de 12 y merge de Inertia.

**Fase 3 (pendiente):** import de listas públicas de AniList, juegos de Steam, CSV de Goodreads y escuchas de ListenBrainz; dashboard de estadísticas (títulos, horas, páginas, episodios, distribución de ratings/géneros); recap anual; export CSV/JSON; recomendaciones con el módulo de chat/IA.
