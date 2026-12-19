import { Progress } from '@/components/ui/progress';
import { useTranslation } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type { MediaEntrySummary, MediaPaginationControls } from '@/types/media';
import MediaLoadMore from '../MediaLoadMore';
import { CoverImage } from '../MediaPoster';
import MediaTagList from '../MediaTagList';
import {
    canIncrementProgress,
    cardAriaLabel,
    cardEntrance,
    cardTagsTitle,
    formatMeta,
    formatProgress,
    formatRatingValue,
    incrementAriaLabel,
    progressAriaLabel,
    progressFillMotion,
    quickIncrementClass,
    staggerStyle,
} from '../shared';
import StatusBadge from '../StatusBadge';

interface ListViewProps extends MediaPaginationControls {
    entries: MediaEntrySummary[];
    onSelect: (id: number) => void;
    onIncrement?: (entry: MediaEntrySummary) => void;
    pendingIncrementIds?: ReadonlySet<number>;
    selectedId: number | null;
}

/**
 * Seven data columns plus a fixed `2rem` slot that reserves room for the
 * absolute `+1` chip, so the button never sits on top of the last column.
 */
const rowGrid =
    'grid grid-cols-[auto_minmax(0,1fr)_2rem] items-center gap-3 md:grid-cols-[auto_minmax(0,2fr)_repeat(5,minmax(0,1fr))_2rem]';

/**
 * Dense table-like view. On phones the six metadata columns collapse into the
 * title block; from `md` up every column gets its own cell.
 *
 * Each row is an `<article>`: the overlay button opens the detail, the grid
 * content is `pointer-events-none` and hidden from assistive technology (the
 * overlay's `cardAriaLabel` is the single accessible name) and the `+1` chip
 * floats above both.
 */
export default function ListView({
    entries,
    onSelect,
    onIncrement,
    pendingIncrementIds,
    selectedId,
    ...pagination
}: ListViewProps) {
    const { t, locale } = useTranslation();
    const isIncrementing = (id: number): boolean =>
        pendingIncrementIds?.has(id) ?? false;

    return (
        <div className="animate-in space-y-2 duration-300 fade-in-0 motion-reduce:animate-none">
            <div
                aria-hidden
                className={cn(
                    rowGrid,
                    'hidden px-3 pb-1 text-[10px] font-black tracking-[0.15em] text-muted-foreground uppercase md:grid',
                )}
            >
                <span className="w-10 truncate">{t('media.list.cover')}</span>
                <span>{t('media.fields.title')}</span>
                <span>{t('media.fields.type')}</span>
                <span>{t('media.fields.status')}</span>
                <span>{t('media.progress.title')}</span>
                <span>{t('media.list.rating')}</span>
                <span>{t('media.list.source')}</span>
            </div>

            <ul role="list" className="space-y-2">
                {entries.map((entry, index) => (
                    <li
                        key={entry.id}
                        className={cardEntrance}
                        style={staggerStyle(index)}
                    >
                        <article
                            className={cn(
                                'group relative rounded-lg border bg-card transition-colors focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 focus-within:ring-offset-background hover:border-primary/50 hover:bg-muted/40 motion-reduce:transition-none',
                                selectedId === entry.id
                                    ? 'border-primary ring-2 ring-primary/30'
                                    : 'border-border',
                            )}
                        >
                            <button
                                type="button"
                                onClick={() => onSelect(entry.id)}
                                aria-label={cardAriaLabel(entry, t, locale)}
                                aria-current={
                                    selectedId === entry.id ? 'true' : undefined
                                }
                                data-media-open={entry.id}
                                title={cardTagsTitle(entry, t)}
                                className="absolute inset-0 z-0 cursor-pointer outline-none"
                            />

                            <div
                                aria-hidden
                                className={cn(
                                    rowGrid,
                                    'pointer-events-none relative z-10 px-3 py-2',
                                )}
                            >
                                <div className="h-14 w-10 overflow-hidden rounded">
                                    <CoverImage entry={entry} />
                                </div>

                                <div className="min-w-0">
                                    <p className="truncate text-sm font-bold text-foreground">
                                        {entry.title}
                                    </p>
                                    <p className="truncate text-[11px] text-muted-foreground">
                                        {formatMeta(entry)}
                                    </p>
                                    <MediaTagList
                                        tags={entry.tags}
                                        className="mt-1"
                                    />
                                    <div className="mt-1 flex items-center gap-2 md:hidden">
                                        <StatusBadge
                                            status={entry.status}
                                            label={entry.status_label}
                                        />
                                        <span className="truncate text-[10px] font-bold text-muted-foreground">
                                            {formatProgress(entry)}
                                        </span>
                                    </div>
                                </div>

                                <span className="hidden text-xs text-muted-foreground md:block">
                                    {entry.type_label}
                                </span>

                                <span className="hidden md:block">
                                    <StatusBadge
                                        status={entry.status}
                                        label={entry.status_label}
                                    />
                                </span>

                                <div className="hidden space-y-1 md:block">
                                    <Progress
                                        value={entry.progress_percent}
                                        aria-label={progressAriaLabel(entry, t)}
                                        aria-valuenow={entry.progress_percent}
                                        aria-valuemin={0}
                                        aria-valuemax={100}
                                        className={cn(
                                            'h-1',
                                            progressFillMotion,
                                        )}
                                    />
                                    <p className="truncate text-[10px] font-bold text-muted-foreground">
                                        {formatProgress(entry) || '—'}
                                    </p>
                                </div>

                                <span className="hidden text-xs font-bold text-foreground md:block">
                                    {entry.rating === null
                                        ? '—'
                                        : formatRatingValue(
                                              entry.rating,
                                              locale,
                                          )}
                                </span>

                                <span className="hidden truncate text-xs text-muted-foreground md:block">
                                    {entry.external_source_label}
                                </span>
                            </div>

                            {onIncrement !== undefined &&
                                canIncrementProgress(entry) && (
                                    <button
                                        type="button"
                                        onClick={(event) => {
                                            event.stopPropagation();
                                            onIncrement(entry);
                                        }}
                                        aria-label={incrementAriaLabel(
                                            entry,
                                            t,
                                        )}
                                        aria-busy={
                                            isIncrementing(entry.id) ||
                                            undefined
                                        }
                                        disabled={isIncrementing(entry.id)}
                                        className={cn(
                                            quickIncrementClass,
                                            'pointer-events-auto absolute top-1/2 right-2 z-20 -translate-y-1/2',
                                        )}
                                    >
                                        +1
                                    </button>
                                )}
                        </article>
                    </li>
                ))}
            </ul>

            <MediaLoadMore {...pagination} />
        </div>
    );
}
