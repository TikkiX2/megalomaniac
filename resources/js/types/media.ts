/**
 * Payloads of the multimedia library.
 *
 * These mirror `MediaEntryResource::summary()` and the index props built by
 * `MediaLibraryController`; keep both sides in sync when the server shape
 * changes.
 */

import type { YooptaValue } from './personal';

export type MediaTypeValue =
    'movie' | 'album' | 'book' | 'manga' | 'anime' | 'game';

export type MediaStatusValue =
    'pending' | 'in_progress' | 'completed' | 'dropped';

export type MediaProgressUnit =
    'views' | 'tracks' | 'pages' | 'chapters' | 'episodes' | 'hours';

export type MediaSourceValue =
    'tmdb' | 'musicbrainz' | 'openlibrary' | 'anilist' | 'igdb' | 'manual';

export type MediaViewMode = 'console' | 'grid' | 'shelf' | 'list';

/**
 * One library tag, shared by the cards, the detail sheet and the filter.
 *
 * Mirrors the `tags` block of `MediaEntryResource::summary()`; the names are
 * already normalized (lowercase, no duplicate whitespace) by the server.
 */
export interface MediaTag {
    id: number;
    name: string;
}

/** Tag of the filter, with the number of entries carrying it. */
export interface MediaTagOption extends MediaTag {
    count: number;
}

export interface MediaEntrySummary {
    id: number;
    type: MediaTypeValue;
    type_label: string;
    title: string;
    year: number | null;
    creator: string | null;
    cover_url: string | null;
    status: MediaStatusValue;
    status_label: string;
    rating: number | null;
    progress_current: number;
    progress_total: number | null;
    progress_unit: MediaProgressUnit | null;
    unit_label: string | null;
    progress_percent: number;
    favorite: boolean;
    tags: MediaTag[];
    session_count: number;
    review_excerpt: string | null;
    external_source: MediaSourceValue;
    external_source_label: string;
    updated_at: string | null;
}

/**
 * One finished cycle as rendered by the detail sheet's history.
 *
 * Mirrors the `sessions` block of `MediaEntryResource::toArray()`; the dates
 * are nullable because a snapshot may be stored without them.
 */
export interface MediaSessionItem {
    id: number;
    started_at: string | null;
    finished_at: string | null;
    rating: number | null;
    review_text: string | null;
    progress_total: number | null;
    unit_label: string | null;
    created_at: string | null;
}

/**
 * One note pinned to a numbered unit of the entry.
 *
 * Mirrors the `notes` block of `MediaEntryResource::toArray()`; `unit_index`
 * is the 1-based episode, chapter or page the note belongs to.
 */
export interface MediaProgressNoteItem {
    id: number;
    unit_index: number;
    body: string;
    updated_at: string | null;
}

/**
 * Detail endpoint payload: the summary block plus the heavy fields the list
 * never needs (full Yoopta review, synopsis, genres, source metadata).
 */
export interface MediaEntryDetail extends MediaEntrySummary {
    /** Ids of {@link MediaEntrySummary.tags}, for the editable draft. */
    tag_ids: number[];
    review: YooptaValue;
    original_title: string | null;
    synopsis: string | null;
    genres: string[] | null;
    metadata: Record<string, unknown> | null;
    external_id: string | null;
    external_url: string | null;
    started_at: string | null;
    finished_at: string | null;
    created_at: string | null;
    sessions: MediaSessionItem[];
    notes: MediaProgressNoteItem[];
}

/**
 * Autosave state of the review editor, rendered by the detail footer.
 *
 * `pending` covers the debounce window before the request starts and `saving`
 * the request itself: the footer shows the same copy for both so the pause
 * after a keystroke never looks like an idle editor. `saved` is confirmation
 * only and clears itself; it is set from the response status, never by
 * comparing `updated_at` (a note or a progress bump also moves it).
 */
export type MediaReviewAutosave =
    'idle' | 'pending' | 'saving' | 'saved' | 'error';

/**
 * One remote search hit. Mirrors `MediaCandidate::toArray()`.
 *
 * A candidate is not a library entry yet: the server re-fetches the source on
 * store and fills whatever the dialog leaves out, so every descriptive field
 * is nullable except the identity (`source` + `external_id`).
 */
export interface MediaCandidate {
    type: MediaTypeValue;
    source: MediaSourceValue;
    external_id: string;
    title: string;
    original_title: string | null;
    year: number | null;
    creator: string | null;
    synopsis: string | null;
    cover_url: string | null;
    genres: string[];
    total_units: number | null;
    progress_unit: MediaProgressUnit;
    metadata: Record<string, unknown>;
}

/** Payload of `GET /multimedia/buscar`. */
export interface MediaSearchResponse {
    candidates: MediaCandidate[];
    failed_sources: string[];
}

export interface MediaOption<T extends string = string> {
    value: T;
    label: string;
}

export interface MediaOptions {
    types: MediaOption<MediaTypeValue>[];
    statuses: MediaOption<MediaStatusValue>[];
    tags: MediaTagOption[];
}

export interface MediaFilters {
    q: string;
    type: MediaTypeValue | null;
    status: MediaStatusValue | null;
    favorite: boolean;
    tag: number | null;
}

export interface MediaCounts {
    total: number;
    by_type: Record<MediaTypeValue, number>;
    by_status: Record<MediaStatusValue, number>;
}

/** One-shot flash message shared by the Inertia middleware. */
export interface MediaFlashProps {
    success?: string | null;
    error?: string | null;
}

/**
 * One page of the paginated views.
 *
 * Mirrors the `pagination` prop of `MediaLibraryController`: `next_page` is
 * `null` on the last page and the whole block is `null` on the console, which
 * ships {@link MediaShelves} instead.
 */
export interface MediaPagination {
    current_page: number;
    last_page: number;
    next_page: number | null;
    total: number;
    per_page: number;
}

/**
 * State the paginated views share to paint "Cargar más".
 *
 * `loaded` is the number of summaries already merged into the page (the client
 * dedupes by id, so it can lag behind `current_page * per_page` after a bump
 * reorders rows); `loading` disables the button while page+1 is in flight.
 */
export interface MediaPaginationControls {
    pagination: MediaPagination | null;
    loaded: number;
    loading: boolean;
    onLoadMore: () => void;
}

/**
 * Short preview of one console shelf.
 *
 * `items` is capped at twelve summaries and `total` is the number of filtered
 * entries of that status, so "Ver todas" can point at the full list even when
 * the shelf only paints a handful.
 */
export interface MediaShelf {
    items: MediaEntrySummary[];
    total: number;
}

/** One shelf per status, in `MediaStatus` order. */
export type MediaShelves = Record<MediaStatusValue, MediaShelf>;

export interface MediaIndexProps {
    /** Layout requested through `?view=`; unknown values fall back to console. */
    view: MediaViewMode;
    /** Console ships none; the paginated views ship one page of summaries. */
    entries: MediaEntrySummary[];
    /** `null` on the console. */
    pagination: MediaPagination | null;
    /** `null` on the paginated views. */
    shelves: MediaShelves | null;
    hero: MediaEntrySummary | null;
    counts: MediaCounts;
    filters: MediaFilters;
    options: MediaOptions;
    flash?: MediaFlashProps;
}
