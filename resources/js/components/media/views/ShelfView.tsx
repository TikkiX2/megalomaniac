import type { MediaEntrySummary, MediaPaginationControls } from '@/types/media';
import MediaLoadMore from '../MediaLoadMore';
import MediaPoster from '../MediaPoster';
import MediaTagList from '../MediaTagList';
import { cardEntrance, formatMeta, staggerStyle } from '../shared';

interface ShelfViewProps extends MediaPaginationControls {
    entries: MediaEntrySummary[];
    onSelect: (id: number) => void;
    onIncrement?: (entry: MediaEntrySummary) => void;
    pendingIncrementIds?: ReadonlySet<number>;
    selectedId: number | null;
}

/**
 * Physical shelf: big posters in a single rail, each one with its caption and
 * a soft reflection under the artwork.
 */
export default function ShelfView({
    entries,
    onSelect,
    onIncrement,
    pendingIncrementIds,
    selectedId,
    ...pagination
}: ShelfViewProps) {
    return (
        <div className="space-y-2">
            <div className="-mx-1 flex animate-in snap-x snap-mandatory [scrollbar-width:thin] gap-5 overflow-x-auto px-1 pt-1 pb-6 duration-300 fade-in-0 motion-reduce:animate-none">
                {entries.map((entry, index) => (
                    <div
                        key={entry.id}
                        className={`w-36 shrink-0 snap-start sm:w-44 ${cardEntrance}`}
                        style={staggerStyle(index)}
                    >
                        <MediaPoster
                            entry={entry}
                            onSelect={onSelect}
                            onIncrement={onIncrement}
                            incrementing={pendingIncrementIds?.has(entry.id)}
                            selected={selectedId === entry.id}
                            caption={false}
                            className="border-border/80 shadow-[0_20px_35px_-18px_rgba(239,68,68,0.55)]"
                        />

                        <div
                            aria-hidden
                            className="mx-3 h-8 rounded-b-full bg-gradient-to-b from-primary/20 to-transparent blur-md"
                        />

                        <div className="space-y-0.5 px-0.5">
                            <p className="line-clamp-1 text-sm font-bold text-foreground">
                                {entry.title}
                            </p>
                            <p className="truncate text-[11px] text-muted-foreground">
                                {formatMeta(entry)}
                            </p>
                            {/* The rail is narrow, so only the first tags fit;
                                the rest collapse into the `+N` counter. */}
                            <MediaTagList
                                tags={entry.tags}
                                limit={2}
                                className="pt-0.5"
                            />
                        </div>
                    </div>
                ))}
            </div>

            <MediaLoadMore {...pagination} />
        </div>
    );
}
