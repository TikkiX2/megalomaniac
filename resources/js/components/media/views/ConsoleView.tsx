import { cn } from '@/lib/utils';
import type { MediaEntrySummary, MediaStatusValue } from '@/types/media';
import MediaTile from '../MediaTile';
import { cardEntrance, staggerStyle } from '../shared';

interface ConsoleViewProps {
    entries: MediaEntrySummary[];
    onSelect: (id: number) => void;
    onIncrement?: (entry: MediaEntrySummary) => void;
    pendingIncrementIds?: ReadonlySet<number>;
    selectedId: number | null;
}

const shelves: { status: MediaStatusValue; title: string; hint: string }[] = [
    {
        status: 'in_progress',
        title: 'En curso',
        hint: 'Retoma donde lo dejaste',
    },
    { status: 'pending', title: 'En la fila', hint: 'Pendientes de empezar' },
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
 * Default view: horizontal shelves, one per status, in reading order. Empty
 * shelves are skipped so a small library does not show four empty rails.
 */
export default function ConsoleView({
    entries,
    onSelect,
    onIncrement,
    pendingIncrementIds,
    selectedId,
}: ConsoleViewProps) {
    const groups = shelves
        .map((shelf) => ({
            ...shelf,
            entries: entries.filter((entry) => entry.status === shelf.status),
        }))
        .filter((group) => group.entries.length > 0);

    return (
        <div className="space-y-8">
            {groups.map((group) => (
                <section
                    key={group.status}
                    aria-labelledby={`media-shelf-${group.status}`}
                    className="animate-in space-y-3 duration-300 fade-in-0 slide-in-from-bottom-1 motion-reduce:animate-none"
                >
                    <div className="flex items-baseline justify-between gap-3">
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
                        <span className="text-[10px] font-black text-muted-foreground">
                            {group.entries.length}
                        </span>
                    </div>

                    <div className="-mx-1 flex snap-x snap-mandatory [scrollbar-width:thin] gap-3 overflow-x-auto px-1 pt-1 pb-2">
                        {group.entries.map((entry, index) => (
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
