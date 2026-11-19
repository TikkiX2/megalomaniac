import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import type { MediaPaginationControls } from '@/types/media';
import { paginationSummary } from './shared';

/**
 * Footer of the paginated views.
 *
 * "Cargar más" asks for `page + 1` without resetting the merge, so the server
 * appends the next sixty summaries to the ones already painted. On the last
 * page the button is gone, but the counter stays as a completion line
 * ("65 de 65 obras") instead of the footer vanishing without a word.
 */
export default function MediaLoadMore({
    pagination,
    loaded,
    loading,
    onLoadMore,
}: MediaPaginationControls) {
    if (pagination === null) {
        return null;
    }

    const isComplete = pagination.next_page === null;

    return (
        <div className="flex flex-col items-center gap-2 pt-2">
            {/* Announces the new page to a screen reader once it lands. */}
            <p
                aria-live="polite"
                className="text-[11px] font-bold tracking-wide text-muted-foreground"
            >
                {paginationSummary(loaded, pagination.total)}
            </p>
            {!isComplete && (
                <Button
                    type="button"
                    variant="outline"
                    onClick={onLoadMore}
                    disabled={loading}
                    aria-busy={loading || undefined}
                    className="border-border bg-card focus-visible:ring-2 focus-visible:ring-ring"
                >
                    {loading && (
                        <Spinner
                            aria-label="Cargando más obras"
                            className="h-4 w-4 text-primary"
                        />
                    )}
                    {loading ? 'Cargando…' : 'Cargar más'}
                </Button>
            )}
        </div>
    );
}
