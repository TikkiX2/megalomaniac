import {
    BookMarked,
    BookOpen,
    Clapperboard,
    Disc3,
    Gamepad2,
    LayoutGrid,
    LibraryBig,
    List,
    MonitorPlay,
    Tv,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { CSSProperties } from 'react';
import type { TranslationKey, TranslationReplacements } from '@/lib/i18n';
import type {
    MediaCandidate,
    MediaEntrySummary,
    MediaProgressUnit,
    MediaSourceValue,
    MediaStatusValue,
    MediaTag,
    MediaTypeValue,
    MediaViewMode,
} from '@/types/media';

/** `localStorage` slot that keeps the last view mode between visits. */
export type MediaLocale = 'es' | 'en';

export type MediaTranslate = (
    key: TranslationKey,
    replacements?: TranslationReplacements,
) => string;

export const MEDIA_VIEW_STORAGE_KEY = 'media-view';

export const DEFAULT_MEDIA_VIEW: MediaViewMode = 'console';

/** Cards after this index skip the stagger, so a big library never waits. */
const STAGGER_LIMIT = 12;

/**
 * Entrance of one card. `fill-mode-both` keeps the card hidden while its
 * delay runs; without it every tile would paint first and then jump.
 */
export const cardEntrance =
    'animate-in fade-in-0 slide-in-from-bottom-1 fill-mode-both duration-300 motion-reduce:animate-none';

/** Stagger offset of a card, capped at {@link STAGGER_LIMIT} cards. */
export function staggerStyle(index: number): CSSProperties | undefined {
    return index < STAGGER_LIMIT
        ? { animationDelay: `${index * 35}ms` }
        : undefined;
}

/**
 * Smooth fill of the progress bar. The Radix indicator animates with
 * `transform`, so nothing here touches width and no layout is animated.
 */
export const progressFillMotion =
    '[&>div]:transition-transform [&>div]:duration-700 [&>div]:ease-out motion-reduce:[&>div]:transition-none';

/** Rating scale of the detail sheet: 0 to 10 in half steps. */
export const RATING_MIN = 0;
export const RATING_MAX = 10;
export const RATING_STEP = 0.1;

/**
 * `8,5` / `9`: locale-aware decimal separator, no forced decimal for whole
 * ratings. `Intl` also keeps the minus sign and other locales out of the
 * payload.
 */
export function formatRatingValue(
    value: number,
    locale: MediaLocale = 'es',
): string {
    return value.toLocaleString(locale === 'en' ? 'en-US' : 'es-AR', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 1,
    });
}

/** `8,5 / 10`, or the explicit "not rated" copy. */
export function formatRating(
    value: number | null,
    t: MediaTranslate,
    locale: MediaLocale = 'es',
): string {
    return value === null
        ? t('media.rating.unrated')
        : `${formatRatingValue(value, locale)} ${t('media.rating.outOf')}`;
}

/**
 * Progress is clamped on the client for instant feedback, but the server
 * remains the authority: it clamps again and derives started/finished dates.
 */
export function clampProgress(value: number, total: number | null): number {
    const floor = Math.max(0, Math.trunc(value));

    if (total === null || total <= 0) {
        return floor;
    }

    return Math.min(floor, total);
}

export interface MediaViewModeOption {
    value: MediaViewMode;
    labelKey: TranslationKey;
    icon: LucideIcon;
}

export const viewModes: MediaViewModeOption[] = [
    { value: 'console', labelKey: 'media.view.console', icon: MonitorPlay },
    { value: 'grid', labelKey: 'media.view.grid', icon: LayoutGrid },
    { value: 'shelf', labelKey: 'media.view.shelf', icon: LibraryBig },
    { value: 'list', labelKey: 'media.view.list', icon: List },
];

export const typeIcon: Record<MediaTypeValue, LucideIcon> = {
    movie: Clapperboard,
    album: Disc3,
    book: BookOpen,
    manga: BookMarked,
    anime: Tv,
    game: Gamepad2,
};

/** Human labels of `MediaSource`, matching `MediaSource::label()`. */
export const sourceLabel: Record<MediaSourceValue, string> = {
    tmdb: 'TMDB',
    musicbrainz: 'MusicBrainz',
    openlibrary: 'OpenLibrary',
    anilist: 'AniList',
    igdb: 'IGDB',
    manual: 'Manual',
};

/** Provider searched for each type; mirrors `MediaType::primarySource()`. */
export const typePrimarySource: Record<MediaTypeValue, MediaSourceValue> = {
    movie: 'tmdb',
    album: 'musicbrainz',
    book: 'openlibrary',
    manga: 'anilist',
    anime: 'anilist',
    game: 'igdb',
};

/** Short copy for the add dialog: which source answers for the chosen type. */
export const typeSourceHintKey: Record<MediaTypeValue, TranslationKey> = {
    movie: 'media.sourceHint.movie',
    album: 'media.sourceHint.album',
    book: 'media.sourceHint.book',
    manga: 'media.sourceHint.manga',
    anime: 'media.sourceHint.anime',
    game: 'media.sourceHint.game',
};

/**
 * Tailwind classes per cover-less entry. Only Ember tokens, so a missing
 * remote poster still looks like part of the library.
 */
const coverGradients: Record<MediaTypeValue, string> = {
    movie: 'from-primary/40 via-secondary to-background',
    album: 'from-secondary via-primary/25 to-background',
    book: 'from-muted via-secondary to-background',
    manga: 'from-primary/30 via-card to-background',
    anime: 'from-primary/25 via-muted to-background',
    game: 'from-primary/35 via-background to-secondary',
};

export function coverFallback(entry: MediaEntrySummary): string {
    return `bg-gradient-to-br ${coverGradients[entry.type]}`;
}

/**
 * Chip/badge tone per status: the active work carries the Ember accent, the
 * finished one keeps an outline, the pending/dropped ones stay quiet.
 */
export function statusTone(status: MediaStatusValue): string {
    switch (status) {
        case 'in_progress':
            return 'border-primary/50 bg-primary/20 text-primary';
        case 'completed':
            return 'border-primary/30 bg-primary/10 text-foreground';
        case 'dropped':
            return 'border-border bg-muted/60 text-muted-foreground';
        case 'pending':
        default:
            return 'border-border bg-secondary text-muted-foreground';
    }
}

/** `12 / 24 episodios`, or just the counter when the total is unknown. */
export function formatProgress(entry: MediaEntrySummary): string {
    const unit = entry.unit_label ?? '';
    const total = entry.progress_total;

    if (total === null || total <= 0) {
        if (entry.progress_current <= 0 || unit === '') {
            return entry.progress_current > 0
                ? String(entry.progress_current)
                : '';
        }

        return `${entry.progress_current} ${unit}`;
    }

    return `${entry.progress_current} / ${total} ${unit}`.trim();
}

/**
 * `60 de 65 obras`: how many rows are painted against the filtered total.
 *
 * `loaded` counts the rows merged so far; it is clamped to `total`, because a
 * stale merge could otherwise claim more rows than the library holds. The
 * singular keeps the copy grammatical for a one-entry library.
 */
export function paginationSummary(
    loaded: number,
    total: number,
    t: MediaTranslate,
): string {
    const shown = Math.max(0, Math.min(loaded, total));

    return t(
        total === 1
            ? 'media.pagination.summaryOne'
            : 'media.pagination.summaryMany',
        { shown, total },
    );
}

/** `1999 · Eiichiro Oda`, dropping whichever half is missing. */
export function formatCandidateMeta(
    candidate: Pick<MediaCandidate, 'year' | 'creator'>,
): string {
    return [candidate.year ?? null, candidate.creator ?? null]
        .filter((part): part is string | number => part !== null && part !== '')
        .join(' · ');
}

/** `1999 · Eiichiro Oda`, dropping whichever half is missing. */
export function formatMeta(entry: MediaEntrySummary): string {
    return formatCandidateMeta(entry);
}

/** Tags painted on a card before collapsing the rest into a `+N` chip. */
export const CARD_TAG_LIMIT = 3;

/**
 * Splits the tags of an entry into the ones a card paints and the rest.
 *
 * Cards have room for a short row of chips, so the tail collapses into a
 * single counter; the detail sheet always shows every tag.
 */
export function visibleTags(
    tags: MediaTag[],
    limit = CARD_TAG_LIMIT,
): { visible: MediaTag[]; hidden: number } {
    return {
        visible: tags.slice(0, Math.max(0, limit)),
        hidden: Math.max(0, tags.length - limit),
    };
}

/** `15 nov 2026`: short label for the started/finished dates. */
export function formatDateLabel(
    value: string,
    locale: MediaLocale = 'es',
): string {
    const [year, month, day] = value.split('-').map(Number);

    if (!year || !month || !day) {
        return value;
    }

    return new Date(year, month - 1, day).toLocaleDateString(
        locale === 'en' ? 'en-US' : 'es-AR',
        {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
        },
    );
}

export function progressAriaLabel(
    entry: MediaEntrySummary,
    t: MediaTranslate,
): string {
    return t('media.a11y.progressOf', {
        title: entry.title,
        percent: entry.progress_percent,
    });
}

/** `19 de 28 episodios`: the same counter as `formatProgress`, spoken form. */
function spokenProgress(entry: MediaEntrySummary, t: MediaTranslate): string {
    const unit =
        entry.unit_label === null || entry.unit_label === ''
            ? ''
            : ` ${entry.unit_label}`;
    const total = entry.progress_total;

    if (total === null || total <= 0) {
        return entry.progress_current > 0
            ? `${entry.progress_current}${unit}`
            : '';
    }

    return t('media.progress.spoken', {
        current: entry.progress_current,
        total,
        unit,
    });
}

/**
 * Accessible name of a library card.
 *
 * `aria-label` replaces the whole subtree for assistive technology, so the
 * progress, rating and tags that the card paints have to travel inside the
 * label. Example: `Frieren — Anime, En curso, 19 de 28 episodios, 68%, 9,2 de
 * 10, etiquetas: ópera, favorita`.
 */
export function cardAriaLabel(
    entry: MediaEntrySummary,
    t: MediaTranslate,
    locale: MediaLocale = 'es',
): string {
    const parts = [`${entry.title} — ${entry.type_label}`, entry.status_label];
    const progress = spokenProgress(entry, t);

    if (progress !== '') {
        parts.push(progress);

        if (entry.progress_percent > 0) {
            parts.push(`${entry.progress_percent}%`);
        }
    }

    if (entry.rating !== null) {
        parts.push(
            t('media.a11y.ratingOf', {
                value: formatRatingValue(entry.rating, locale),
            }),
        );
    }

    const { visible, hidden } = visibleTags(entry.tags);

    if (visible.length > 0) {
        const names = visible.map((tag) => tag.name).join(', ');

        parts.push(
            hidden > 0
                ? t('media.a11y.tagsMore', { names, count: hidden })
                : t('media.a11y.tags', { names }),
        );
    }

    return parts.join(', ');
}

/**
 * Whether a card offers the quick `+1`.
 *
 * A finished or abandoned cycle never moves again, and an entry that already
 * reached its total has nothing left to advance. When the total is unknown
 * (or zero, which the server treats as unknown) the next unit is always valid.
 */
export function canIncrementProgress(entry: MediaEntrySummary): boolean {
    if (entry.status === 'completed' || entry.status === 'dropped') {
        return false;
    }

    return (
        entry.progress_total === null ||
        entry.progress_total <= 0 ||
        entry.progress_current < entry.progress_total
    );
}

/** Singular of each unit: `+1` advances “un episodio”, never “un episodios”. */
const unitSingularKey: Record<MediaProgressUnit, TranslationKey> = {
    views: 'media.unit.views',
    tracks: 'media.unit.tracks',
    pages: 'media.unit.pages',
    chapters: 'media.unit.chapters',
    episodes: 'media.unit.episodes',
    hours: 'media.unit.hours',
};

/**
 * Accessible name of the quick `+1` button, e.g. `Avanzar un episodio de
 * Frieren`. The unit is part of the name because the visible chip is only
 * `+1`; entries without a known unit fall back to the generic copy.
 */
export function incrementAriaLabel(
    entry: MediaEntrySummary,
    t: MediaTranslate,
): string {
    if (entry.progress_unit === null) {
        return t('media.a11y.increment', { title: entry.title });
    }

    return t('media.a11y.incrementUnit', {
        unit: t(unitSingularKey[entry.progress_unit]),
        title: entry.title,
    });
}

/**
 * Look of the card `+1`: a compact round chip that stays readable over any
 * cover. Cards add their own position on top of it. A disabled chip keeps its
 * quiet colours, so a pending bump never looks like a hover affordance.
 */
export const quickIncrementClass =
    'inline-flex h-6 min-w-6 cursor-pointer items-center justify-center rounded-full border border-primary/50 bg-background/85 px-1 text-[10px] leading-none font-black text-primary backdrop-blur-sm transition-colors outline-none hover:border-primary hover:bg-primary hover:text-primary-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-reduce:transition-none disabled:cursor-wait disabled:opacity-60 disabled:hover:border-primary/50 disabled:hover:bg-background/85 disabled:hover:text-primary';

/**
 * Full tag names for the card `title`, or `undefined` when every tag is
 * already painted.
 *
 * The visual layer of a card is `pointer-events-none`, so the `+N` chip can
 * never show its own tooltip; the card-level `title` (set on the overlay
 * button) is the one pointer users can actually reach.
 */
export function cardTagsTitle(
    entry: MediaEntrySummary,
    t: MediaTranslate,
    limit = CARD_TAG_LIMIT,
): string | undefined {
    const { hidden } = visibleTags(entry.tags, limit);

    if (hidden === 0) {
        return undefined;
    }

    return t('media.a11y.tagsTitle', {
        names: entry.tags.map((tag) => tag.name).join(', '),
    });
}

/**
 * Spoken result of a quick `+1`, e.g. `Progreso actualizado: 12 de 24
 * episodios de Frieren`. The optimistic counter matches the value the card
 * just sent; the server clamps it with the same bounds.
 */
export function incrementAnnouncement(
    entry: MediaEntrySummary,
    t: MediaTranslate,
): string {
    const current = entry.progress_current + 1;
    const total = entry.progress_total;
    const unit = entry.unit_label;

    if (total === null || total <= 0) {
        return unit === null
            ? t('media.a11y.incrementAnnouncement.count', {
                  current,
                  title: entry.title,
              })
            : t('media.a11y.incrementAnnouncement.unit', {
                  current,
                  unit,
                  title: entry.title,
              });
    }

    return unit === null
        ? t('media.a11y.incrementAnnouncement.total', {
              current,
              total,
              title: entry.title,
          })
        : t('media.a11y.incrementAnnouncement.totalUnit', {
              current,
              total,
              unit,
              title: entry.title,
          });
}

/** Characters of the hero review quoted in its accessible name. */
export const HERO_REVIEW_LABEL_LIMIT = 120;

/**
 * Hero excerpt for the accessible name: one line, at most ~120 characters.
 *
 * The hero is a single button, so its `aria-label` replaces the whole subtree
 * and the visible review panel would otherwise be unreachable for assistive
 * technology. Returns `null` when there is nothing to quote.
 */
export function heroReviewLabel(
    excerpt: string | null,
    limit = HERO_REVIEW_LABEL_LIMIT,
): string | null {
    const text = excerpt?.replace(/\s+/g, ' ').trim() ?? '';

    if (text === '') {
        return null;
    }

    if (text.length <= limit) {
        return text;
    }

    const cut = text.slice(0, limit);
    const lastSpace = cut.lastIndexOf(' ');
    const head = lastSpace > limit / 2 ? cut.slice(0, lastSpace) : cut;

    return `${head.trimEnd()}…`;
}

/**
 * Reads the persisted view mode. Storage can be unavailable (private mode,
 * disabled cookies), so every access is guarded and falls back to the
 * console layout.
 */
export function readStoredView(): MediaViewMode {
    if (typeof window === 'undefined') {
        return DEFAULT_MEDIA_VIEW;
    }

    try {
        const stored = window.localStorage.getItem(MEDIA_VIEW_STORAGE_KEY);

        return viewModes.some((mode) => mode.value === stored)
            ? (stored as MediaViewMode)
            : DEFAULT_MEDIA_VIEW;
    } catch {
        return DEFAULT_MEDIA_VIEW;
    }
}

export function storeView(view: MediaViewMode): void {
    if (typeof window === 'undefined') {
        return;
    }

    try {
        window.localStorage.setItem(MEDIA_VIEW_STORAGE_KEY, view);
    } catch {
        // A blocked storage must never break the view switch.
    }
}
