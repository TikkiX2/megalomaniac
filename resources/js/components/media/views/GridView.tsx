import type { MediaEntrySummary, MediaPaginationControls } from '@/types/media';
import MediaLoadMore from '../MediaLoadMore';
import MediaPoster from '../MediaPoster';
import { cardEntrance, staggerStyle } from '../shared';

interface GridViewProps extends MediaPaginationControls {
    entries: MediaEntrySummary[];
    onSelect: (id: number) => void;
    onIncrement?: (entry: MediaEntrySummary) => void;
    pendingIncrementIds?: ReadonlySet<number>;
    selectedId: number | null;
}

/** Poster wall: two columns on phones, six on wide screens. */
export default function GridView({
    entries,
    onSelect,
    onIncrement,
    pendingIncrementIds,
    selectedId,
    ...pagination
}: GridViewProps) {
    return (
        <div className="space-y-4">
            <div className="grid animate-in grid-cols-2 gap-3 duration-300 fade-in-0 motion-reduce:animate-none sm:grid-cols-3 sm:gap-4 lg:grid-cols-5 xl:grid-cols-6">
                {entries.map((entry, index) => (
                    <div
                        key={entry.id}
                        className={cardEntrance}
                        style={staggerStyle(index)}
                    >
                        <MediaPoster
                            entry={entry}
                            onSelect={onSelect}
                            onIncrement={onIncrement}
                            incrementing={pendingIncrementIds?.has(entry.id)}
                            selected={selectedId === entry.id}
                        />
                    </div>
                ))}
            </div>

            <MediaLoadMore {...pagination} />
        </div>
    );
}
