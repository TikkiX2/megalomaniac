import { Star } from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import { useTranslation } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type { MediaEntrySummary } from '@/types/media';
import { CoverImage } from './MediaPoster';
import MediaTagList from './MediaTagList';
import {
    canIncrementProgress,
    cardAriaLabel,
    cardTagsTitle,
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

interface MediaTileProps {
    entry: MediaEntrySummary;
    onSelect: (id: number) => void;
    onIncrement?: (entry: MediaEntrySummary) => void;
    /** A `+1` for this entry is in flight: the chip is disabled and busy. */
    incrementing?: boolean;
    selected?: boolean;
    className?: string;
}

/**
 * Wide 16:9 card of the console view. Rails read like a dashboard row, so the
 * artwork is a background and the useful numbers stay in the card body.
 *
 * Like every library card it is an `<article>` with an absolute overlay button
 * for the detail, a `pointer-events-none` content layer and the optional `+1`
 * chip on top; the overlay owns the single accessible name of the card.
 */
export default function MediaTile({
    entry,
    onSelect,
    onIncrement,
    incrementing = false,
    selected = false,
    className,
}: MediaTileProps) {
    const { t, locale } = useTranslation();
    const Icon = typeIcon[entry.type];
    const hasProgress =
        entry.progress_percent > 0 || entry.progress_current > 0;
    const showIncrement =
        onIncrement !== undefined && canIncrementProgress(entry);

    return (
        <article
            className={cn(
                'group relative flex w-[248px] shrink-0 snap-start flex-col overflow-hidden rounded-xl border bg-card text-left shadow-lg shadow-black/30 transition duration-200 focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 focus-within:ring-offset-background hover:-translate-y-0.5 hover:border-primary/60 hover:shadow-primary/20 motion-reduce:transition-none motion-reduce:hover:translate-y-0 sm:w-[288px]',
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
                <div className="relative aspect-video w-full">
                    <CoverImage entry={entry} />

                    <div className="absolute inset-0 bg-gradient-to-t from-background via-background/20 to-transparent" />

                    <div className="absolute inset-x-2 top-2 flex items-center gap-1">
                        <StatusBadge
                            status={entry.status}
                            label={entry.status_label}
                        />
                        <span className="inline-flex items-center gap-1 rounded-full bg-background/70 px-1.5 py-0.5 text-[10px] font-black tracking-widest text-muted-foreground uppercase backdrop-blur-sm">
                            <Icon aria-hidden className="h-3 w-3" />
                            {entry.type_label}
                        </span>
                    </div>

                    <p className="absolute inset-x-2 bottom-2 line-clamp-1 text-sm font-bold text-foreground drop-shadow">
                        {entry.title}
                    </p>
                </div>

                <div className="space-y-2 p-3">
                    <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-[11px] text-muted-foreground">
                            {formatMeta(entry)}
                        </p>
                        {entry.rating !== null && (
                            <span className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-bold text-foreground">
                                <Star
                                    aria-hidden
                                    className="h-3 w-3 fill-primary text-primary"
                                />
                                {formatRatingValue(entry.rating, locale)}
                            </span>
                        )}
                    </div>

                    <MediaTagList tags={entry.tags} />

                    {hasProgress ? (
                        <div className="space-y-1">
                            <Progress
                                value={entry.progress_percent}
                                aria-label={progressAriaLabel(entry, t)}
                                aria-valuenow={entry.progress_percent}
                                aria-valuemin={0}
                                aria-valuemax={100}
                                className={cn('h-1', progressFillMotion)}
                            />
                            <p className="text-[10px] font-bold text-muted-foreground">
                                {formatProgress(entry)}
                            </p>
                        </div>
                    ) : (
                        <p className="text-[10px] font-bold text-muted-foreground">
                            {t('media.progress.none')}
                        </p>
                    )}
                </div>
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
