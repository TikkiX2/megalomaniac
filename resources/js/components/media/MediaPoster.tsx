import { Star } from 'lucide-react';
import { useState } from 'react';
import { Progress } from '@/components/ui/progress';
import { useTranslation } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type { MediaEntrySummary } from '@/types/media';
import MediaTagList from './MediaTagList';
import {
    canIncrementProgress,
    cardAriaLabel,
    cardTagsTitle,
    coverFallback,
    formatMeta,
    formatProgress,
    formatRatingValue,
    incrementAriaLabel,
    progressAriaLabel,
    progressFillMotion,
    quickIncrementClass,
    typeIcon,
} from './shared';
import StatusBadge from './StatusBadge';

interface CoverImageProps {
    entry: MediaEntrySummary;
    className?: string;
}

/**
 * Remote cover with a type-tinted fallback. A broken or absent image never
 * leaves a hole in the layout: the entry keeps its type glyph instead.
 */
export function CoverImage({ entry, className }: CoverImageProps) {
    const [broken, setBroken] = useState(false);
    const Icon = typeIcon[entry.type];
    const showImage =
        typeof entry.cover_url === 'string' &&
        entry.cover_url !== '' &&
        !broken;

    return (
        <div
            className={cn(
                'h-full w-full overflow-hidden',
                !showImage && coverFallback(entry),
                className,
            )}
        >
            {showImage ? (
                <img
                    src={entry.cover_url ?? ''}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    onError={() => setBroken(true)}
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                />
            ) : (
                <div
                    aria-hidden
                    className="flex h-full w-full items-center justify-center"
                >
                    <Icon
                        className="h-1/3 w-1/3 text-foreground/25"
                        strokeWidth={1.25}
                    />
                </div>
            )}
        </div>
    );
}

interface MediaPosterProps {
    entry: MediaEntrySummary;
    onSelect: (id: number) => void;
    onIncrement?: (entry: MediaEntrySummary) => void;
    /** A `+1` for this entry is in flight: the chip is disabled and busy. */
    incrementing?: boolean;
    selected?: boolean;
    caption?: boolean;
    className?: string;
}

/**
 * Poster card used by the grid and shelf views.
 *
 * The card is an `<article>` with three layers: an absolute overlay button
 * that opens the detail (the only focusable part of the content), the visual
 * content above it with `pointer-events-none` so every click falls through to
 * the overlay, and the optional `+1` chip on top of both. The overlay carries
 * the single accessible name of the card (`cardAriaLabel`), so the painted
 * content is hidden from assistive technology to keep one announcement per
 * card. Keyboard focus paints the ring on the article (`focus-within`), which
 * also covers the `+1` button.
 */
export default function MediaPoster({
    entry,
    onSelect,
    onIncrement,
    incrementing = false,
    selected = false,
    caption = true,
    className,
}: MediaPosterProps) {
    const { t, locale } = useTranslation();
    const hasProgress =
        entry.progress_percent > 0 || entry.progress_current > 0;
    const showIncrement =
        onIncrement !== undefined && canIncrementProgress(entry);

    return (
        <article
            className={cn(
                'group relative flex w-full flex-col overflow-hidden rounded-xl border bg-card text-left shadow-lg shadow-black/30 transition duration-200 focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 focus-within:ring-offset-background hover:-translate-y-1 hover:border-primary/60 hover:shadow-primary/20 motion-reduce:transition-none motion-reduce:hover:translate-y-0',
                selected
                    ? 'border-primary ring-2 ring-primary/40'
                    : 'border-border',
                className,
            )}
        >
            <button
                type="button"
                onClick={() => onSelect(entry.id)}
                aria-label={cardAriaLabel(entry, t, locale)}
                aria-current={selected ? 'true' : undefined}
                data-media-open={entry.id}
                title={cardTagsTitle(entry, t)}
                className="absolute inset-0 z-0 cursor-pointer outline-none"
            />

            <div
                aria-hidden
                className="pointer-events-none relative z-10 flex w-full flex-col"
            >
                <div className="relative aspect-[2/3] w-full">
                    <CoverImage entry={entry} />

                    <div className="absolute inset-0 bg-gradient-to-t from-background via-background/10 to-transparent" />

                    <div className="absolute inset-x-2 top-2 flex items-start">
                        <StatusBadge
                            status={entry.status}
                            label={entry.status_label}
                        />
                    </div>

                    <div className="absolute inset-x-0 bottom-0 space-y-1.5 bg-gradient-to-t from-background via-background/80 to-transparent p-2.5 pt-6">
                        {hasProgress && (
                            <Progress
                                value={entry.progress_percent}
                                aria-label={progressAriaLabel(entry, t)}
                                aria-valuenow={entry.progress_percent}
                                aria-valuemin={0}
                                aria-valuemax={100}
                                className={cn(
                                    'h-1 bg-background/70',
                                    progressFillMotion,
                                )}
                            />
                        )}

                        <div className="flex items-center justify-between gap-2 text-[10px] font-bold text-muted-foreground">
                            <span className="truncate">
                                {hasProgress ? formatProgress(entry) : ''}
                            </span>
                            <span className="inline-flex shrink-0 items-center gap-1.5">
                                {entry.favorite && (
                                    <span className="inline-flex items-center rounded-full bg-background/70 p-0.5">
                                        <Star
                                            aria-hidden
                                            className="h-3 w-3 fill-primary text-primary"
                                        />
                                    </span>
                                )}
                                {entry.rating !== null && (
                                    <span className="inline-flex items-center gap-0.5 text-foreground">
                                        <Star
                                            aria-hidden
                                            className="h-3 w-3 fill-primary text-primary"
                                        />
                                        {formatRatingValue(
                                            entry.rating,
                                            locale,
                                        )}
                                    </span>
                                )}
                            </span>
                        </div>
                    </div>
                </div>

                {caption && (
                    <div className="w-full space-y-1 p-3">
                        <p className="line-clamp-2 text-sm leading-tight font-bold text-foreground">
                            {entry.title}
                        </p>
                        <p className="truncate text-[11px] text-muted-foreground">
                            {formatMeta(entry)}
                        </p>
                        <MediaTagList tags={entry.tags} className="pt-0.5" />
                    </div>
                )}
            </div>

            {showIncrement && (
                <button
                    type="button"
                    onClick={(event) => {
                        event.stopPropagation();
                        onIncrement(entry);
                    }}
                    aria-label={incrementAriaLabel(entry, t)}
                    aria-busy={incrementing || undefined}
                    disabled={incrementing}
                    className={cn(
                        quickIncrementClass,
                        'pointer-events-auto absolute top-2 right-2 z-20',
                    )}
                >
                    +1
                </button>
            )}
        </article>
    );
}
