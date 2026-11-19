import { Star } from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import type { MediaEntrySummary } from '@/types/media';
import { CoverImage } from './MediaPoster';
import MediaTagList from './MediaTagList';
import {
    cardAriaLabel,
    formatMeta,
    formatProgress,
    formatRatingValue,
    progressAriaLabel,
    progressFillMotion,
    typeIcon,
} from './shared';
import StatusBadge from './StatusBadge';

interface MediaTileProps {
    entry: MediaEntrySummary;
    onSelect: (id: number) => void;
    selected?: boolean;
    className?: string;
}

/**
 * Wide 16:9 card of the console view. Rails read like a dashboard row, so the
 * artwork is a background and the useful numbers stay in the card body.
 */
export default function MediaTile({
    entry,
    onSelect,
    selected = false,
    className,
}: MediaTileProps) {
    const Icon = typeIcon[entry.type];
    const hasProgress =
        entry.progress_percent > 0 || entry.progress_current > 0;

    return (
        <button
            type="button"
            onClick={() => onSelect(entry.id)}
            aria-label={cardAriaLabel(entry)}
            aria-current={selected ? 'true' : undefined}
            className={cn(
                'group flex w-[248px] shrink-0 snap-start flex-col overflow-hidden rounded-xl border bg-card text-left shadow-lg shadow-black/30 transition duration-200 outline-none hover:-translate-y-0.5 hover:border-primary/60 hover:shadow-primary/20 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-reduce:transition-none motion-reduce:hover:translate-y-0 sm:w-[288px]',
                selected
                    ? 'border-primary ring-2 ring-primary/40'
                    : 'border-border',
                className,
            )}
        >
            <div className="relative aspect-video w-full">
                <CoverImage entry={entry} />

                <div
                    aria-hidden
                    className="absolute inset-0 bg-gradient-to-t from-background via-background/20 to-transparent"
                />

                <div className="absolute inset-x-2 top-2 flex items-center justify-between gap-1">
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
                            {formatRatingValue(entry.rating)}
                        </span>
                    )}
                </div>

                <MediaTagList tags={entry.tags} />

                {hasProgress ? (
                    <div className="space-y-1">
                        <Progress
                            value={entry.progress_percent}
                            aria-label={progressAriaLabel(entry)}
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
                        Sin progreso
                    </p>
                )}
            </div>
        </button>
    );
}
