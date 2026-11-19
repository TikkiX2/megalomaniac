import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import type { MediaEntrySummary } from '@/types/media';
import { CoverImage } from '../MediaPoster';
import MediaTagList from '../MediaTagList';
import {
    cardAriaLabel,
    cardEntrance,
    formatMeta,
    formatProgress,
    formatRatingValue,
    progressAriaLabel,
    progressFillMotion,
    staggerStyle,
} from '../shared';
import StatusBadge from '../StatusBadge';

interface ListViewProps {
    entries: MediaEntrySummary[];
    onSelect: (id: number) => void;
    selectedId: number | null;
}

const rowGrid =
    'grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 md:grid-cols-[auto_minmax(0,2fr)_repeat(5,minmax(0,1fr))]';

/**
 * Dense table-like view. On phones the six metadata columns collapse into the
 * title block; from `md` up every column gets its own cell.
 */
export default function ListView({
    entries,
    onSelect,
    selectedId,
}: ListViewProps) {
    return (
        <div className="animate-in space-y-2 duration-300 fade-in-0 motion-reduce:animate-none">
            <div
                aria-hidden
                className={cn(
                    rowGrid,
                    'hidden px-3 pb-1 text-[10px] font-black tracking-[0.15em] text-muted-foreground uppercase md:grid',
                )}
            >
                <span className="w-10 truncate">Portada</span>
                <span>Título</span>
                <span>Tipo</span>
                <span>Estado</span>
                <span>Progreso</span>
                <span>Nota</span>
                <span>Fuente</span>
            </div>

            <ul role="list" className="space-y-2">
                {entries.map((entry, index) => (
                    <li
                        key={entry.id}
                        className={cardEntrance}
                        style={staggerStyle(index)}
                    >
                        <button
                            type="button"
                            onClick={() => onSelect(entry.id)}
                            aria-label={cardAriaLabel(entry)}
                            aria-current={
                                selectedId === entry.id ? 'true' : undefined
                            }
                            className={cn(
                                rowGrid,
                                'w-full rounded-lg border bg-card px-3 py-2 text-left transition-colors outline-none hover:border-primary/50 hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-reduce:transition-none',
                                selectedId === entry.id
                                    ? 'border-primary ring-2 ring-primary/30'
                                    : 'border-border',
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
                                    aria-label={progressAriaLabel(entry)}
                                    aria-valuenow={entry.progress_percent}
                                    aria-valuemin={0}
                                    aria-valuemax={100}
                                    className={cn('h-1', progressFillMotion)}
                                />
                                <p className="truncate text-[10px] font-bold text-muted-foreground">
                                    {formatProgress(entry) || '—'}
                                </p>
                            </div>

                            <span className="hidden text-xs font-bold text-foreground md:block">
                                {entry.rating === null
                                    ? '—'
                                    : formatRatingValue(entry.rating)}
                            </span>

                            <span className="hidden truncate text-xs text-muted-foreground md:block">
                                {entry.external_source_label}
                            </span>
                        </button>
                    </li>
                ))}
            </ul>
        </div>
    );
}
