import { cn } from '@/lib/utils';
import type { MediaTag } from '@/types/media';
import { CARD_TAG_LIMIT, visibleTags } from './shared';

interface MediaTagListProps {
    tags: MediaTag[];
    /** Chips painted before the tail collapses into a `+N` chip. */
    limit?: number;
    className?: string;
}

/**
 * Read-only tag chips of a card.
 *
 * A card is an article with one labeled overlay button, so the chips are
 * presentational: they are hidden from assistive technology and their names
 * travel inside the `aria-label` built by `cardAriaLabel()`. Inside a card the
 * layer is `pointer-events-none`, so the `+N` chip cannot show its own
 * tooltip; the overlay's `title` (see `cardTagsTitle()`) carries the full names
 * for pointer users.
 */
export default function MediaTagList({
    tags,
    limit = CARD_TAG_LIMIT,
    className,
}: MediaTagListProps) {
    const { visible, hidden } = visibleTags(tags, limit);

    if (visible.length === 0) {
        return null;
    }

    return (
        <span
            aria-hidden
            className={cn('flex flex-wrap items-center gap-1', className)}
        >
            {visible.map((tag) => (
                <span
                    key={tag.id}
                    className="max-w-24 truncate rounded-full border border-primary/25 bg-primary/15 px-1.5 py-0.5 text-[10px] leading-tight font-bold text-primary"
                >
                    {tag.name}
                </span>
            ))}

            {hidden > 0 && (
                <span
                    title={tags
                        .slice(limit)
                        .map((tag) => tag.name)
                        .join(', ')}
                    className="rounded-full border border-border bg-secondary px-1.5 py-0.5 text-[10px] leading-tight font-bold text-muted-foreground"
                >
                    +{hidden}
                </span>
            )}
        </span>
    );
}
