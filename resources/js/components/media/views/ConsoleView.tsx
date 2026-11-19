import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type {
    MediaEntrySummary,
    MediaShelves,
    MediaStatusValue,
} from '@/types/media';
import MediaTile from '../MediaTile';
import { cardEntrance, staggerStyle } from '../shared';

interface ConsoleViewProps {
    shelves: MediaShelves | null;
    onSelect: (id: number) => void;
    onIncrement?: (entry: MediaEntrySummary) => void;
    pendingIncrementIds?: ReadonlySet<number>;
    selectedId: number | null;
    /** Opens the full paginated grid filtered by one shelf status. */
    onSeeAll: (status: MediaStatusValue) => void;
}

const shelfOrder: { status: MediaStatusValue; title: string; hint: string }[] =
    [
        {
            status: 'in_progress',
            title: 'En curso',
            hint: 'Retoma donde lo dejaste',
        },
        {
            status: 'pending',
            title: 'En la fila',
            hint: 'Pendientes de empezar',
        },
        {
            status: 'completed',
            title: 'Terminadas',
            hint: 'Ya vistas, leídas o jugadas',
        },
        {
            status: 'dropped',
            title: 'Abandonadas',
            hint: 'Las que dejaste a medias',
        },
    ];

/**
 * Default view: horizontal shelves, one per status, in reading order.
 *
 * The server ships at most twelve summaries per shelf plus the filtered total,
 * so a shelf with more entries advertises "Ver todas" and opens the paginated
 * grid narrowed to that status. Empty shelves are skipped so a small library
 * does not show four empty rails.
 */
export default function ConsoleView({
    shelves,
    onSelect,
    onIncrement,
    pendingIncrementIds,
    selectedId,
    onSeeAll,
}: ConsoleViewProps) {
    const groups = shelfOrder.flatMap((shelf) => {
        const group = shelves?.[shelf.status];

        return group === undefined || group.items.length === 0
            ? []
            : [{ ...shelf, items: group.items, total: group.total }];
    });

    return (
        <div className="space-y-8">
            {groups.map((group) => (
                <section
                    key={group.status}
                    aria-labelledby={`media-shelf-${group.status}`}
                    className="animate-in space-y-3 duration-300 fade-in-0 slide-in-from-bottom-1 motion-reduce:animate-none"
                >
                    <div className="flex items-center justify-between gap-3">
                        <div>
                            <h2
                                id={`media-shelf-${group.status}`}
                                className="text-xs font-black tracking-[0.2em] text-muted-foreground uppercase"
                            >
                                {group.title}
                            </h2>
                            <p className="text-[11px] text-muted-foreground/70">
                                {group.hint}
                            </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                            <span
                                aria-label={`${group.total} ${group.total === 1 ? 'obra' : 'obras'}`}
                                className="text-[10px] font-black text-muted-foreground"
                            >
                                {group.total}
                            </span>
                            {/* The preview already holds the whole shelf:
                                the grid would paint the same rail again. */}
                            {group.items.length < group.total && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => onSeeAll(group.status)}
                                    aria-label={`Ver todas las obras en ${group.title}`}
                                    className="h-7 gap-1 px-2 text-[11px] font-bold text-muted-foreground hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
                                >
                                    Ver todas
                                    <ArrowRight
                                        aria-hidden
                                        className="h-3.5 w-3.5"
                                    />
                                </Button>
                            )}
                        </div>
                    </div>

                    <div className="-mx-1 flex snap-x snap-mandatory [scrollbar-width:thin] gap-3 overflow-x-auto px-1 pt-1 pb-2">
                        {group.items.map((entry, index) => (
                            <div
                                key={entry.id}
                                className={cn(
                                    cardEntrance,
                                    'shrink-0 snap-start',
                                )}
                                style={staggerStyle(index)}
                            >
                                <MediaTile
                                    entry={entry}
                                    onSelect={onSelect}
                                    onIncrement={onIncrement}
                                    incrementing={pendingIncrementIds?.has(
                                        entry.id,
                                    )}
                                    selected={selectedId === entry.id}
                                />
                            </div>
                        ))}
                    </div>
                </section>
            ))}
        </div>
    );
}
