import { Star } from 'lucide-react';
import { useState } from 'react';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import type { MediaEntrySummary } from '@/types/media';
import MediaTagList from './MediaTagList';
import {
    cardAriaLabel,
    coverFallback,
    formatMeta,
    formatProgress,
    formatRatingValue,
    progressAriaLabel,
    progressFillMotion,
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
    selected?: boolean;
    caption?: boolean;
    className?: string;
}

/**
 * Poster card used by the grid and shelf views. The whole card is the button:
 * keyboard users get one stop per entry and the focus ring is the only
 * affordance, no nested interactive elements.
 */
export default function MediaPoster({
    entry,
    onSelect,
    selected = false,
    caption = true,
    className,
}: MediaPosterProps) {
    const hasProgress =
        entry.progress_percent > 0 || entry.progress_current > 0;

    return (
        <button
            type="button"
            onClick={() => onSelect(entry.id)}
            aria-label={cardAriaLabel(entry)}
            aria-current={selected ? 'true' : undefined}
            className={cn(
                'group relative flex w-full flex-col overflow-hidden rounded-xl border bg-card text-left shadow-lg shadow-black/30 transition duration-200 outline-none hover:-translate-y-1 hover:border-primary/60 hover:shadow-primary/20 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-reduce:transition-none motion-reduce:hover:translate-y-0',
                selected
                    ? 'border-primary ring-2 ring-primary/40'
                    : 'border-border',
                className,
            )}
        >
            <div className="relative aspect-[2/3] w-full">
                <CoverImage entry={entry} />

                <div
                    aria-hidden
                    className="absolute inset-0 bg-gradient-to-t from-background via-background/10 to-transparent"
                />

                <div className="absolute inset-x-2 top-2 flex items-start justify-between gap-1">
                    <StatusBadge
                        status={entry.status}
                        label={entry.status_label}
                    />
                    {entry.favorite && (
                        <span className="rounded-full bg-background/70 p-1 backdrop-blur-sm">
                            <Star
                                aria-hidden
                                className="h-3 w-3 fill-primary text-primary"
                            />
                            <span className="sr-only">Favorita</span>
                        </span>
                    )}
                </div>

                <div className="absolute inset-x-0 bottom-0 space-y-1.5 bg-gradient-to-t from-background via-background/80 to-transparent p-2.5 pt-6">
                    {hasProgress && (
                        <Progress
                            value={entry.progress_percent}
                            aria-label={progressAriaLabel(entry)}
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
                        {entry.rating !== null && (
                            <span className="inline-flex shrink-0 items-center gap-0.5 text-foreground">
                                <Star
                                    aria-hidden
                                    className="h-3 w-3 fill-primary text-primary"
                                />
                                {formatRatingValue(entry.rating)}
                            </span>
                        )}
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
        </button>
    );
}
