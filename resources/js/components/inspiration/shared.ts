import type { TranslationKey, TranslationReplacements } from '@/lib/i18n';

/**
 * Shared types and small helpers for the inspiration surface.
 *
 * The explore/search endpoints degrade per source, so every prop that the
 * partial-reload payload may omit is typed optional at the page boundary and
 * defaulted there (never dereferenced blindly in a nested component).
 */

export interface InspirationItem {
    source: string;
    source_id: string;
    title: string | null;
    author: string | null;
    author_url: string | null;
    page_url: string;
    image_url: string;
    thumbnail_url: string | null;
    width: number | null;
    height: number | null;
    tags: string[];
    dominant_color: string | null;
    license: string | null;
    maturity: string | null;
}

export interface SourceStatus {
    enabled: boolean;
    configured: boolean;
    down: boolean;
    cache_age_minutes: number | null;
    error_at: string | null;
}

export interface ResultGroup {
    source: string;
    items: InspirationItem[];
    has_more: boolean;
    from_cache: boolean;
    age_minutes: number | null;
    stale?: boolean;
}

export interface BoardOption {
    id: number;
    name: string;
    project_id: number | null;
    project_name: string | null;
    count: number;
}

export interface ProjectOption {
    id: number;
    name: string;
}

export type DownloadState = 'idle' | 'downloading' | 'queued' | 'failed';

export interface SavedMoodboardItem {
    id: number;
    source: string;
    source_id: string;
    title: string | null;
    author: string | null;
    page_url: string;
    tags: string[];
    license: string | null;
    maturity: string | null;
    download_status: 'thumb' | 'full' | 'failed';
    thumb_url: string;
    image_url: string;
    full_url: string | null;
    width: number | null;
    height: number | null;
}

/**
 * Superset accepted by the Lightbox so explore items (remote, result payload)
 * and moodboard items (persisted, local) can share one viewer without mapping
 * either shape. Only the fields the viewer actually reads are required.
 */
export interface LightboxItem {
    source: string;
    source_id: string;
    title: string | null;
    author: string | null;
    page_url: string;
    image_url: string;
    width: number | null;
    height: number | null;
    tags: string[];
    license: string | null;
    maturity: string | null;
    author_url?: string | null;
    thumbnail_url?: string | null;
    /** Moodboard alias for `thumbnail_url`. */
    thumb_url?: string | null;
    /** Present on persisted moodboard items. */
    id?: number;
    download_status?: 'thumb' | 'full' | 'failed';
    full_url?: string | null;
}

/**
 * Human labels for the adapter keys. Mirrors `Source::label()` on the backend
 * without shipping the whole registry to the client. Keys not listed fall back
 * to a capitalised key.
 */
const SOURCE_LABELS: Record<string, string> = {
    deviantart: 'DeviantArt',
    artstation: 'ArtStation',
    wallhaven: 'Wallhaven',
    openverse: 'Openverse',
    zerochan: 'Zerochan',
    gelbooru: 'Gelbooru',
    arena: 'Are.na',
    met: 'The Met',
    aic: 'Art Institute of Chicago',
    flickr: 'Flickr',
    tumblr: 'Tumblr',
    unsplash: 'Unsplash',
    pexels: 'Pexels',
    pixabay: 'Pixabay',
    discogs: 'Discogs',
    giphy: 'Giphy',
    europeana: 'Europeana',
    rijksmuseum: 'Rijksmuseum',
    wikiart: 'WikiArt',
    designspiration: 'Designspiration',
    savee: 'Savee',
    trendlist: 'Trend List',
    posterspy: 'PosterSpy',
    lapaninja: 'Lapa Ninja',
    godly: 'Godly',
    darkmode: 'Dark Mode Design',
    brutalist: 'Brutalist Websites',
    archdaily: 'ArchDaily',
    itsnicethat: "It's Nice That",
    cosmos: 'Cosmos',
    '500px': '500px',
    behance: 'Behance',
    dribbble: 'Dribbble',
    awwwards: 'Awwwards',
    newgrounds: 'Newgrounds',
    pixiv: 'Pixiv',
    bandcamp: 'Bandcamp',
    pinterest: 'Pinterest',
    cara: 'Cara',
    mobbin: 'Mobbin',
};

export function sourceLabel(key: string): string {
    return SOURCE_LABELS[key] ?? key.charAt(0).toUpperCase() + key.slice(1);
}

/**
 * Stable per-source accent. Hashed instead of a fixed map so a new adapter
 * registered in the backend still gets a color without a frontend change.
 */
const SOURCE_COLORS = [
    'bg-primary text-primary-foreground',
    'bg-sky-500/90 text-white',
    'bg-amber-500/90 text-black',
    'bg-emerald-600/90 text-white',
    'bg-violet-500/90 text-white',
    'bg-rose-500/90 text-white',
    'bg-cyan-600/90 text-white',
    'bg-orange-500/90 text-black',
    'bg-teal-600/90 text-white',
];

export function sourceColorClass(key: string): string {
    let hash = 0;

    for (let i = 0; i < key.length; i += 1) {
        hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
    }

    return SOURCE_COLORS[hash % SOURCE_COLORS.length];
}

/**
 * Relative cache age for a source chip: `hace 3h` / `hace 25m`.
 */
export function formatCacheAge(
    minutes: number | null,
    t: (key: TranslationKey, replacements?: TranslationReplacements) => string,
): string | null {
    if (minutes === null) {
        return null;
    }

    if (minutes < 60) {
        return t('inspiration.cacheAge.minutes', {
            count: Math.max(1, Math.round(minutes)),
        });
    }

    return t('inspiration.cacheAge.hours', {
        count: Math.round(minutes / 60),
    });
}
