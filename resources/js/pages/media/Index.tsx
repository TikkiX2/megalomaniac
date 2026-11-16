import { Head, router } from '@inertiajs/react';
import { ArrowRight, LibraryBig, Plus, Star, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import AddMediaDialog from '@/components/media/AddMediaDialog';
import MediaDetailSheet from '@/components/media/MediaDetailSheet';
import { CoverImage } from '@/components/media/MediaPoster';
import MediaTabs from '@/components/media/MediaTabs';
import MediaToolbar from '@/components/media/MediaToolbar';
import {
    cardAriaLabel,
    formatMeta,
    formatProgress,
    progressAriaLabel,
    readStoredView,
    storeView,
} from '@/components/media/shared';
import StatusBadge from '@/components/media/StatusBadge';
import ConsoleView from '@/components/media/views/ConsoleView';
import GridView from '@/components/media/views/GridView';
import ListView from '@/components/media/views/ListView';
import ShelfView from '@/components/media/views/ShelfView';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import media from '@/routes/media';
import type {
    MediaEntrySummary,
    MediaFilters,
    MediaIndexProps,
    MediaStatusValue,
    MediaTypeValue,
    MediaViewMode,
} from '@/types/media';

/**
 * Props that the filter navigation may refresh. The options never change, so
 * they stay out of the partial reload.
 */
const PARTIAL_PROPS = ['entries', 'counts', 'filters', 'hero'];

const SEARCH_DEBOUNCE_MS = 300;

/**
 * Whether the URL carries a filter. The hero always reflects the whole
 * library, so it steps aside as soon as the list is narrowed.
 */
function hasActiveFilters(filters: MediaFilters): boolean {
    return (
        filters.q !== '' ||
        filters.type !== null ||
        filters.status !== null ||
        filters.favorite
    );
}

export default function Index({
    entries,
    hero,
    counts,
    filters,
    options,
    flash,
}: MediaIndexProps) {
    const [view, setView] = useState<MediaViewMode>(readStoredView);
    const [search, setSearch] = useState(filters.q);
    const [selectedId, setSelectedId] = useState<number | null>(null);
    const [addOpen, setAddOpen] = useState(false);
    // Remounts the dialog on every open, so each session starts from a clean
    // search without an effect that resets state after the fact.
    const [addSession, setAddSession] = useState(0);

    // The last query this page sent. When `filters.q` changes to anything
    // else, the change came from back/forward navigation and the input has to
    // follow it.
    const lastAppliedQuery = useRef(filters.q);

    // Latest merged filters, so two quick chip clicks build on each other
    // instead of on a stale render.
    const filtersRef = useRef<MediaFilters>(filters);

    // Flash banners can be dismissed; the key pairs the message with the
    // library total, so dismissing "Obra añadida." never hides the banner of
    // the next successful add (even with identical copy).
    const [dismissedFlash, setDismissedFlash] = useState<string | null>(null);
    const flashMessage = flash?.success ?? flash?.error ?? null;
    const flashKey = `${flash?.success ?? ''}|${flash?.error ?? ''}|${counts.total}`;
    const showFlash = flashMessage !== null && dismissedFlash !== flashKey;

    useEffect(() => {
        filtersRef.current = filters;

        if (filters.q !== lastAppliedQuery.current) {
            lastAppliedQuery.current = filters.q;
            setSearch(filters.q);
        }
    }, [filters]);

    const navigate = useCallback((next: Partial<MediaFilters>) => {
        const merged: MediaFilters = { ...filtersRef.current, ...next };
        const query: Record<string, string | number> = {};

        if (merged.q !== '') {
            query.q = merged.q;
        }

        if (merged.type !== null) {
            query.type = merged.type;
        }

        if (merged.status !== null) {
            query.status = merged.status;
        }

        if (merged.favorite) {
            query.favorite = 1;
        }

        filtersRef.current = merged;

        router.get(media.index().url, query, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
            only: PARTIAL_PROPS,
        });
    }, []);

    // 300 ms debounce: typing does not fire one request per keystroke.
    useEffect(() => {
        const query = search.trim();

        if (query === filters.q) {
            return;
        }

        const timer = window.setTimeout(() => {
            lastAppliedQuery.current = query;
            navigate({ q: query });
        }, SEARCH_DEBOUNCE_MS);

        return () => window.clearTimeout(timer);
    }, [search, filters.q, navigate]);

    const changeType = (type: MediaTypeValue | null) =>
        navigate({ q: search.trim(), type });

    const changeStatus = (status: MediaStatusValue | null) =>
        navigate({ q: search.trim(), status });

    const changeFavorite = (favorite: boolean) =>
        navigate({ q: search.trim(), favorite });

    const changeView = (next: MediaViewMode) => {
        setView(next);
        storeView(next);
    };

    const resetFilters = () => {
        setSearch('');
        lastAppliedQuery.current = '';
        navigate({ q: '', type: null, status: null, favorite: false });
    };

    const hasFilters = hasActiveFilters(filters) || search.trim() !== '';

    const handleSheetClose = useCallback(() => {
        setSelectedId(null);
    }, []);

    const openAdd = useCallback(() => {
        setAddSession((session) => session + 1);
        setAddOpen(true);
    }, []);

    const viewProps = {
        entries,
        onSelect: setSelectedId,
        selectedId,
    };

    return (
        <>
            <Head title="Multimedia" />

            <div className="space-y-6 px-4 py-6 sm:px-6 lg:px-8">
                <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                    <div className="space-y-1">
                        <p className="text-[10px] font-black tracking-[0.25em] text-primary uppercase">
                            Biblioteca
                        </p>
                        <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
                            Multimedia
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            {counts.total === 0
                                ? 'Todo lo que ves, lees, escuchas y juegas, en un solo sitio.'
                                : `${counts.total} ${counts.total === 1 ? 'obra' : 'obras'} en tu biblioteca.`}
                        </p>
                    </div>

                    <Button
                        type="button"
                        onClick={openAdd}
                        aria-haspopup="dialog"
                        aria-expanded={addOpen}
                        className="self-start shadow-[0_0_18px_rgba(239,68,68,0.3)] hover:bg-primary/90 sm:self-auto"
                    >
                        <Plus aria-hidden className="h-4 w-4" />
                        Añadir obra
                    </Button>
                </header>

                {showFlash && (
                    <div
                        role={flash?.success ? 'status' : 'alert'}
                        className={`flex items-start justify-between gap-3 rounded-xl border p-3 text-sm ${
                            flash?.success
                                ? 'border-primary/30 bg-primary/10 text-primary'
                                : 'border-destructive/40 bg-destructive/10 text-destructive'
                        }`}
                    >
                        <p className="font-bold">{flashMessage}</p>
                        <button
                            type="button"
                            onClick={() => setDismissedFlash(flashKey)}
                            aria-label="Descartar aviso"
                            className="-m-1 shrink-0 rounded-full p-1 opacity-80 transition-opacity outline-none hover:opacity-100 focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
                        >
                            <X aria-hidden className="h-4 w-4" />
                        </button>
                    </div>
                )}

                {hero !== null &&
                    entries.length > 0 &&
                    !hasActiveFilters(filters) && (
                        <HeroBand
                            entry={hero}
                            onSelect={setSelectedId}
                            selected={selectedId === hero.id}
                        />
                    )}

                <MediaTabs
                    types={options.types}
                    counts={counts}
                    value={filters.type}
                    onChange={changeType}
                />

                <MediaToolbar
                    filters={filters}
                    statuses={options.statuses}
                    counts={counts}
                    search={search}
                    view={view}
                    onSearchChange={setSearch}
                    onViewChange={changeView}
                    onStatusChange={changeStatus}
                    onFavoriteChange={changeFavorite}
                />

                {entries.length === 0 ? (
                    <EmptyState
                        hasFilters={hasFilters}
                        onReset={resetFilters}
                        onAdd={openAdd}
                    />
                ) : (
                    <div>
                        {view === 'grid' ? (
                            <GridView {...viewProps} />
                        ) : view === 'shelf' ? (
                            <ShelfView {...viewProps} />
                        ) : view === 'list' ? (
                            <ListView {...viewProps} />
                        ) : (
                            <ConsoleView {...viewProps} />
                        )}
                    </div>
                )}

                {/* Detail sheet: any card (or the hero) sets `selectedId`. */}
                <MediaDetailSheet
                    open={selectedId !== null}
                    entryId={selectedId}
                    statuses={options.statuses}
                    onClose={handleSheetClose}
                />

                {/* Add dialog: remote search with a manual fallback. */}
                <AddMediaDialog
                    key={addSession}
                    open={addOpen}
                    types={options.types}
                    defaultType={filters.type ?? 'movie'}
                    onOpenChange={setAddOpen}
                />
            </div>
        </>
    );
}

interface HeroBandProps {
    entry: MediaEntrySummary;
    onSelect: (id: number) => void;
    selected: boolean;
}

/**
 * "Keep going" band. It is a single button like every other card, so the hero
 * opens the same detail panel as the rest of the library.
 */
function HeroBand({ entry, onSelect, selected }: HeroBandProps) {
    return (
        <button
            type="button"
            onClick={() => onSelect(entry.id)}
            aria-label={`Continuar: ${cardAriaLabel(entry)}`}
            className={`group relative block w-full overflow-hidden rounded-2xl border bg-card text-left shadow-lg shadow-black/40 transition-colors outline-none hover:border-primary/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-reduce:transition-none ${
                selected
                    ? 'border-primary ring-2 ring-primary/30'
                    : 'border-border'
            }`}
        >
            <div aria-hidden className="absolute inset-0 opacity-45">
                <CoverImage entry={entry} />
            </div>
            <div
                aria-hidden
                className="absolute inset-0 bg-gradient-to-r from-background via-background/85 to-background/10"
            />

            <div className="relative flex flex-col gap-3 p-5 sm:p-6 md:max-w-xl">
                <span className="inline-flex items-center gap-1 text-[10px] font-black tracking-[0.25em] text-primary uppercase">
                    Continuar
                    <ArrowRight aria-hidden className="h-3 w-3" />
                </span>

                <div className="space-y-1">
                    <h2 className="line-clamp-1 text-xl font-extrabold tracking-tight text-foreground sm:text-2xl">
                        {entry.title}
                    </h2>
                    <p className="text-xs text-muted-foreground">
                        {formatMeta(entry)}
                    </p>
                </div>

                <div className="max-w-sm space-y-1.5">
                    <Progress
                        value={entry.progress_percent}
                        aria-label={progressAriaLabel(entry)}
                        aria-valuenow={entry.progress_percent}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        className="h-1.5 bg-background/70"
                    />
                    <div className="flex items-center justify-between text-[11px] font-bold text-muted-foreground">
                        <span>{formatProgress(entry) || 'Sin progreso'}</span>
                        <span>{entry.progress_percent}%</span>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge
                        status={entry.status}
                        label={entry.status_label}
                    />
                    {entry.favorite && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-muted-foreground">
                            <Star
                                aria-hidden
                                className="h-3 w-3 fill-primary text-primary"
                            />
                            Favorita
                        </span>
                    )}
                </div>
            </div>
        </button>
    );
}

interface EmptyStateProps {
    hasFilters: boolean;
    onReset: () => void;
    onAdd: () => void;
}

function EmptyState({ hasFilters, onReset, onAdd }: EmptyStateProps) {
    return (
        <div className="animate-in rounded-2xl border border-dashed border-border bg-card/60 px-6 py-14 text-center fade-in-0 motion-reduce:animate-none">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/15 text-primary">
                <LibraryBig aria-hidden className="h-6 w-6" />
            </div>
            <h2 className="text-lg font-bold text-foreground">
                {hasFilters
                    ? 'Nada coincide con los filtros'
                    : 'Tu biblioteca está vacía'}
            </h2>
            <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
                {hasFilters
                    ? 'Prueba con otro tipo, otro estado o una búsqueda distinta.'
                    : 'Añade tu primera película, libro, manga, álbum o juego para empezar.'}
            </p>
            <div className="mt-5 flex justify-center gap-2">
                {hasFilters ? (
                    <Button type="button" variant="outline" onClick={onReset}>
                        Limpiar filtros
                    </Button>
                ) : (
                    <Button type="button" onClick={onAdd}>
                        <Plus aria-hidden className="h-4 w-4" />
                        Añadir obra
                    </Button>
                )}
            </div>
        </div>
    );
}
