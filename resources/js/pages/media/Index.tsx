import { Head, router } from '@inertiajs/react';
import { LibraryBig, Plus, SearchX, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import AddMediaDialog from '@/components/media/AddMediaDialog';
import MediaDetailSheet from '@/components/media/MediaDetailSheet';
import MediaHero from '@/components/media/MediaHero';
import MediaTabs from '@/components/media/MediaTabs';
import MediaToolbar from '@/components/media/MediaToolbar';
import {
    incrementAnnouncement,
    readStoredView,
    storeView,
} from '@/components/media/shared';
import ConsoleView from '@/components/media/views/ConsoleView';
import GridView from '@/components/media/views/GridView';
import ListView from '@/components/media/views/ListView';
import ShelfView from '@/components/media/views/ShelfView';
import { Button } from '@/components/ui/button';
import media from '@/routes/media';
import type {
    MediaEntrySummary,
    MediaFilters,
    MediaFlashProps,
    MediaIndexProps,
    MediaStatusValue,
    MediaTypeValue,
    MediaViewMode,
} from '@/types/media';

/**
 * Props that a filter navigation may refresh. The hero always speaks for the
 * whole library and the options only change on write (a new tag, a new
 * entry), so the partial reload asks for the filter-bearing props plus the
 * tag options the toolbar paints.
 */
const PARTIAL_PROPS = ['entries', 'counts', 'filters', 'options', 'hero'];

const SEARCH_DEBOUNCE_MS = 300;

/** Id of the page title, the focus fallback when an incremented card is gone. */
const MEDIA_TITLE_ID = 'media-library-title';

/**
 * Focuses the overlay of the card that sent a quick `+1`, or the page title
 * when that card no longer exists. Runs on the next frame so React has already
 * committed the refreshed entries. Focus only moves when it was dropped to
 * `<body>` (a disabled chip or an unmounted card); someone who moved on with
 * Tab or a click keeps their focus.
 */
function recoverCardFocus(id: number): void {
    window.requestAnimationFrame(() => {
        if (document.activeElement !== document.body) {
            return;
        }

        const card = document.querySelector<HTMLElement>(
            `[data-media-open="${id}"]`,
        );
        const target = card ?? document.getElementById(MEDIA_TITLE_ID);

        target?.focus({ preventScroll: true });
    });
}

/**
 * Whether the URL carries a filter. The hero always reflects the whole
 * library, so it steps aside as soon as the list is narrowed.
 */
function hasActiveFilters(filters: MediaFilters): boolean {
    return (
        filters.q !== '' ||
        filters.type !== null ||
        filters.status !== null ||
        filters.favorite ||
        filters.tag !== null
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

    // Entries with a `+1` request in flight. The set is mirrored in a ref so
    // two clicks in the same tick cannot slip past the guard before React
    // renders; the state copy only drives the disabled chips.
    const [pendingIncrements, setPendingIncrements] = useState<
        ReadonlySet<number>
    >(() => new Set());
    const pendingIncrementsRef = useRef<Set<number>>(new Set());

    // Id of the card that must recover focus once the refreshed entries land.
    const focusAfterIncrement = useRef<number | null>(null);

    // Spoken result of the last quick bump. The partial reload leaves `flash`
    // behind, and a card that changes shelf is unmounted, so this is the only
    // confirmation a screen reader gets.
    const [progressMessage, setProgressMessage] = useState('');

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

        if (merged.tag !== null) {
            query.tag = merged.tag;
        }

        filtersRef.current = merged;

        router.get(media.index().url, query, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
            only: PARTIAL_PROPS,
            // `entries` is not a merge prop today, but Task 11 turns it into
            // one: without `reset`, every filter change would append the new
            // rows to the old list instead of replacing it.
            reset: PARTIAL_PROPS,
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

    // A tag filter outlives its tag only when the last tagged entry is
    // deleted: the options no longer carry it, so the select could not show
    // the active filter. Fall back to the whole library instead of a filter
    // nobody can see or clear from the toolbar.
    useEffect(() => {
        if (filters.tag === null) {
            return;
        }

        if (options.tags.some((tag) => tag.id === filters.tag)) {
            return;
        }

        navigate({ tag: null });
    }, [filters.tag, options.tags, navigate]);

    const changeType = (type: MediaTypeValue | null) =>
        navigate({ q: search.trim(), type });

    const changeStatus = (status: MediaStatusValue | null) =>
        navigate({ q: search.trim(), status });

    const changeFavorite = (favorite: boolean) =>
        navigate({ q: search.trim(), favorite });

    const changeTag = (tag: number | null) =>
        navigate({ q: search.trim(), tag });

    const changeView = (next: MediaViewMode) => {
        setView(next);
        storeView(next);
    };

    const resetFilters = () => {
        setSearch('');
        lastAppliedQuery.current = '';
        navigate({
            q: '',
            type: null,
            status: null,
            favorite: false,
            tag: null,
        });
    };

    const hasFilters = hasActiveFilters(filters) || search.trim() !== '';

    const handleSheetClose = useCallback(() => {
        setSelectedId(null);
    }, []);

    /**
     * Quick `+1` from a card. The clicked card carries the `progress_current`
     * it painted, so the request only moves one unit forward; the server clamps
     * it against the total and derives the started/finished dates. Only the
     * three props the cards and the hero paint come back, so the library does
     * not flash through a full reload.
     *
     * The card holds the only copy of `current`, so a second click inside the
     * same round trip would resend the same number and silently lose the bump:
     * the pending set makes further clicks on that entry a no-op while other
     * entries stay free.
     */
    const handleIncrement = useCallback((entry: MediaEntrySummary) => {
        if (pendingIncrementsRef.current.has(entry.id)) {
            return;
        }

        pendingIncrementsRef.current.add(entry.id);
        setPendingIncrements(new Set(pendingIncrementsRef.current));

        // The chip is disabled while the request runs and a card can change
        // shelf, so focus is recovered from the effect below once the DOM
        // shows the refreshed entries.
        focusAfterIncrement.current = entry.id;
        setProgressMessage(incrementAnnouncement(entry));

        router.post(
            media.progress(entry.id).url,
            { current: entry.progress_current + 1 },
            {
                preserveScroll: true,
                preserveState: true,
                only: ['entries', 'counts', 'hero'],
                onError: () => {
                    // The entries do not change on an error, so the effect
                    // cannot recover focus: do it here instead.
                    focusAfterIncrement.current = null;
                    setProgressMessage('No se pudo actualizar el progreso.');
                    recoverCardFocus(entry.id);
                },
                onFinish: () => {
                    pendingIncrementsRef.current.delete(entry.id);
                    setPendingIncrements(new Set(pendingIncrementsRef.current));
                },
            },
        );
    }, []);

    /**
     * Gives focus back to the card that sent the `+1`. The console view can
     * move an entry to another shelf, which unmounts the chip and drops focus
     * on `<body>`; the overlay button is the stable target. When the card is
     * gone (or the person already focused something else) focus stays put and
     * the live region carries the confirmation.
     */
    useEffect(() => {
        const id = focusAfterIncrement.current;

        if (id === null) {
            return;
        }

        focusAfterIncrement.current = null;
        recoverCardFocus(id);
    }, [entries]);

    /**
     * The sheet confirms its own writes, so the page flash that comes with the
     * same redirect is marked as seen: closing the sheet does not repeat the
     * success copy. A later flash (another message or another total) still
     * renders.
     */
    const consumeFlash = useCallback(
        (payload: MediaFlashProps) => {
            setDismissedFlash(
                `${payload.success ?? ''}|${payload.error ?? ''}|${counts.total}`,
            );
        },
        [counts.total],
    );

    const openAdd = useCallback(() => {
        setAddSession((session) => session + 1);
        setAddOpen(true);
    }, []);

    const viewProps = {
        entries,
        onSelect: setSelectedId,
        onIncrement: handleIncrement,
        pendingIncrementIds: pendingIncrements,
        selectedId,
    };

    return (
        <>
            <Head title="Multimedia" />

            <div className="space-y-6 px-4 py-6 sm:px-6 lg:px-8">
                {/* Quick `+1` confirmation: the partial reload skips `flash`
                    and the card may move to another shelf. */}
                <div
                    role="status"
                    aria-live="polite"
                    aria-atomic
                    className="sr-only"
                >
                    {progressMessage}
                </div>

                <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                    <div className="space-y-1">
                        <p className="text-[10px] font-black tracking-[0.25em] text-primary uppercase">
                            Biblioteca
                        </p>
                        <h1
                            id={MEDIA_TITLE_ID}
                            tabIndex={-1}
                            className="rounded-sm text-2xl font-extrabold tracking-tight text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:text-3xl"
                        >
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
                        <MediaHero
                            hero={hero}
                            onOpen={setSelectedId}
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
                    tags={options.tags}
                    counts={counts}
                    search={search}
                    view={view}
                    onSearchChange={setSearch}
                    onViewChange={changeView}
                    onStatusChange={changeStatus}
                    onFavoriteChange={changeFavorite}
                    onTagChange={changeTag}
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
                    onFlashConsumed={consumeFlash}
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

interface EmptyStateProps {
    hasFilters: boolean;
    onReset: () => void;
    onAdd: () => void;
}

/**
 * Two different dead ends, two different answers: an empty library invites the
 * first entry, a filtered miss offers a way back to the whole shelf.
 */
function EmptyState({ hasFilters, onReset, onAdd }: EmptyStateProps) {
    const Icon = hasFilters ? SearchX : LibraryBig;

    return (
        <div className="animate-in rounded-2xl border border-dashed border-border bg-card/60 px-6 py-14 text-center fade-in-0 motion-reduce:animate-none">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/15 text-primary">
                <Icon aria-hidden className="h-6 w-6" />
            </div>
            <h2 className="text-lg font-bold text-foreground">
                {hasFilters
                    ? 'Ninguna obra coincide'
                    : 'Tu biblioteca está vacía'}
            </h2>
            <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
                {hasFilters
                    ? 'La búsqueda o los filtros activos no dejan nada en pantalla. Vuelve a la biblioteca completa para seguir explorando.'
                    : 'Añade tu primera película, libro, manga, álbum o juego y empieza a llevar su progreso, su nota y tu reseña.'}
            </p>
            <div className="mt-5 flex justify-center">
                {hasFilters ? (
                    <Button
                        type="button"
                        variant="outline"
                        onClick={onReset}
                        className="border-border bg-card focus-visible:ring-2 focus-visible:ring-ring"
                    >
                        Limpiar filtros
                    </Button>
                ) : (
                    <Button
                        type="button"
                        onClick={onAdd}
                        className="focus-visible:ring-2 focus-visible:ring-ring"
                    >
                        <Plus aria-hidden className="h-4 w-4" />
                        Añadir obra
                    </Button>
                )}
            </div>
        </div>
    );
}
