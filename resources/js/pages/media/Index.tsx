import { Head, router } from '@inertiajs/react';
import { LibraryBig, Plus, SearchX, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { useTranslation } from '@/lib/i18n';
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

const SEARCH_DEBOUNCE_MS = 300;

/** Id of the page title, the focus fallback when an incremented card is gone. */
const MEDIA_TITLE_ID = 'media-library-title';

/**
 * Props a filter or view navigation refreshes.
 *
 * The hero always speaks for the whole library and the options only change on
 * write, so they ride along with the filter-bearing props; the row payload is
 * the one the target view actually paints (the console ships shelves, the
 * paginated views ship a page plus its pagination block).
 *
 * @return array<int, string>
 */
function partialPropsFor(view: MediaViewMode): string[] {
    const shared = ['view', 'counts', 'filters', 'options', 'hero'];

    return view === 'console'
        ? [...shared, 'shelves']
        : [...shared, 'entries', 'pagination'];
}

/**
 * Merged rows without repeated ids.
 *
 * Inertia appends page 2 to page 1, but the server orders by `updated_at`, so a
 * quick `+1` between the two requests can shift a row into both pages. The map
 * keeps the position of the first copy and the data of the last one: the row
 * never repeats and the stale snapshot loses.
 */
function dedupeEntries(entries: MediaEntrySummary[]): MediaEntrySummary[] {
    const byId = new Map<number, MediaEntrySummary>();

    entries.forEach((entry) => {
        byId.set(entry.id, entry);
    });

    return Array.from(byId.values());
}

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
 * Moves focus to the page title after a layout change.
 *
 * The control that asked for the new view ("Ver todas", a toolbar button) can
 * be unmounted by the response, dropping focus on `<body>`. The title is
 * stable across views and has a programmatic target (`tabIndex={-1}`), so it
 * becomes the landing point and the screen reader announces the new context.
 */
function focusPageTitle(): void {
    window.requestAnimationFrame(() => {
        document.getElementById(MEDIA_TITLE_ID)?.focus({ preventScroll: true });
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
    view,
    entries,
    pagination,
    shelves,
    hero,
    counts,
    filters,
    options,
    flash,
}: MediaIndexProps) {
    const { t } = useTranslation();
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

    // "Cargar más" in flight. Same ref/state pair as the `+1` chips: a double
    // click must not request the same page twice and append it twice.
    const [loadingMore, setLoadingMore] = useState(false);
    const loadingMoreRef = useRef(false);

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

    // The stored view preference is reconciled once per mount: the URL wins
    // when it carries `view`, otherwise a different stored mode triggers one
    // request. The ref keeps React's strict-mode double effect from doing it
    // twice.
    const viewPreferenceApplied = useRef(false);

    // Flash banners can be dismissed; the key pairs the message with the
    // library total, so dismissing "Obra añadida." never hides the banner of
    // the next successful add (even with identical copy).
    const [dismissedFlash, setDismissedFlash] = useState<string | null>(null);
    const flashMessage = flash?.success ?? flash?.error ?? null;
    const flashKey = `${flash?.success ?? ''}|${flash?.error ?? ''}|${counts.total}`;
    const showFlash = flashMessage !== null && dismissedFlash !== flashKey;

    const rows = useMemo(() => dedupeEntries(entries), [entries]);

    const consoleTotal = useMemo(
        () =>
            shelves === null
                ? 0
                : Object.values(shelves).reduce(
                      (total, shelf) => total + shelf.total,
                      0,
                  ),
        [shelves],
    );

    const hasEntries = view === 'console' ? consoleTotal > 0 : rows.length > 0;

    useEffect(() => {
        filtersRef.current = filters;

        if (filters.q !== lastAppliedQuery.current) {
            lastAppliedQuery.current = filters.q;
            setSearch(filters.q);
        }
    }, [filters]);

    /** Query string of one navigation: active filters plus the layout. */
    const buildQuery = useCallback(
        (
            merged: MediaFilters,
            targetView: MediaViewMode,
        ): Record<string, string | number> => {
            const query: Record<string, string | number> = {
                view: targetView,
            };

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

            return query;
        },
        [],
    );

    /**
     * Navigates to the library with new filters and/or another layout.
     *
     * The view travels in the query because it changes the server payload, and
     * `entries` is always reset: it is a merge prop, so without the reset every
     * filter change would append the new rows to the ones already painted.
     *
     * Filter typing uses `replace` so a search never floods the history, while
     * a layout change pushes an entry: Back returns to the console instead of
     * leaving the library.
     */
    const navigate = useCallback(
        (
            next: Partial<MediaFilters>,
            targetView: MediaViewMode = view,
            replace = true,
        ) => {
            const merged: MediaFilters = { ...filtersRef.current, ...next };
            filtersRef.current = merged;

            router.get(media.index().url, buildQuery(merged, targetView), {
                preserveState: true,
                preserveScroll: true,
                replace,
                only: partialPropsFor(targetView),
                reset: ['entries'],
            });
        },
        [buildQuery, view],
    );

    // First mount: the URL carries `view` when the person followed a link
    // (e.g. a console shelf), and that choice wins. Without it, the last view
    // they picked in the toolbar is restored with one request.
    useEffect(() => {
        if (viewPreferenceApplied.current) {
            return;
        }

        viewPreferenceApplied.current = true;

        const url = new URL(window.location.href);
        const stored = readStoredView();

        if (url.searchParams.has('view')) {
            storeView(view);

            return;
        }

        if (stored === view) {
            return;
        }

        storeView(stored);

        router.get(media.index().url, buildQuery(filtersRef.current, stored), {
            preserveState: true,
            preserveScroll: true,
            replace: true,
            only: partialPropsFor(stored),
            reset: ['entries'],
        });
    }, [view, buildQuery]);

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
        if (next === view) {
            return;
        }

        storeView(next);
        navigate({}, next, false);
        focusPageTitle();
    };

    /**
     * "Ver todas" on a console shelf: the paginated grid narrowed to that
     * status, keeping any search, type, favorite or tag filter already active.
     * The shelf button disappears with the console, so focus lands on the title.
     */
    const seeAll = useCallback(
        (status: MediaStatusValue) => {
            storeView('grid');
            navigate({ status }, 'grid', false);
            focusPageTitle();
        },
        [navigate],
    );

    /**
     * Appends the next page. No `reset`: the whole point is that Inertia merges
     * the new summaries after the sixty already painted. The button vanishes
     * once `next_page` is null, so this never asks for a page that isn't there.
     */
    const loadMore = useCallback(() => {
        const nextPage = pagination?.next_page ?? null;

        if (nextPage === null || loadingMoreRef.current) {
            return;
        }

        loadingMoreRef.current = true;
        setLoadingMore(true);

        router.get(
            media.index().url,
            { ...buildQuery(filtersRef.current, view), page: nextPage },
            {
                preserveState: true,
                preserveScroll: true,
                // The merged rows live in the client cache, not in the URL:
                // keeping the address bar on page 1 means a later `+1` (whose
                // redirect returns to the current URL) still lands on page 1
                // after its merge reset.
                preserveUrl: true,
                only: ['entries', 'pagination'],
                onFinish: () => {
                    loadingMoreRef.current = false;
                    setLoadingMore(false);
                },
            },
        );
    }, [buildQuery, pagination, view]);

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
     * props the cards and the hero paint come back, so the library does not
     * flash through a full reload.
     *
     * The card holds the only copy of `current`, so a second click inside the
     * same round trip would resend the same number and silently lose the bump:
     * the pending set makes further clicks on that entry a no-op while other
     * entries stay free.
     *
     * `entries` is reset here too: the merge prop would otherwise keep the
     * bumped row in its old slot and append the fresh copy, painting it twice.
     * The console has no rows and refreshes its shelves instead.
     */
    const handleIncrement = useCallback(
        (entry: MediaEntrySummary) => {
            if (pendingIncrementsRef.current.has(entry.id)) {
                return;
            }

            pendingIncrementsRef.current.add(entry.id);
            setPendingIncrements(new Set(pendingIncrementsRef.current));

            // The chip is disabled while the request runs and a card can
            // change shelf, so focus is recovered from the effect below once
            // the DOM shows the refreshed entries.
            focusAfterIncrement.current = entry.id;
            setProgressMessage(incrementAnnouncement(entry, t));

            router.post(
                media.progress(entry.id).url,
                { current: entry.progress_current + 1 },
                {
                    preserveScroll: true,
                    preserveState: true,
                    only:
                        view === 'console'
                            ? ['shelves', 'counts', 'hero']
                            : ['entries', 'pagination', 'counts', 'hero'],
                    reset: ['entries'],
                    onError: () => {
                        // The entries do not change on an error, so the effect
                        // cannot recover focus: do it here instead.
                        focusAfterIncrement.current = null;
                        setProgressMessage(
                            t('media.progress.updateErrorShort'),
                        );
                        recoverCardFocus(entry.id);
                    },
                    onFinish: () => {
                        pendingIncrementsRef.current.delete(entry.id);
                        setPendingIncrements(
                            new Set(pendingIncrementsRef.current),
                        );
                    },
                },
            );
        },
        [view, t],
    );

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
    }, [entries, shelves]);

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

    const paginatedProps = {
        entries: rows,
        onSelect: setSelectedId,
        onIncrement: handleIncrement,
        pendingIncrementIds: pendingIncrements,
        selectedId,
        pagination,
        loaded: rows.length,
        loading: loadingMore,
        onLoadMore: loadMore,
    };

    return (
        <>
            <Head title={t('media.title')} />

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
                            {t('media.kicker')}
                        </p>
                        <h1
                            id={MEDIA_TITLE_ID}
                            tabIndex={-1}
                            className="rounded-sm text-2xl font-extrabold tracking-tight text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:text-3xl"
                        >
                            {t('media.title')}
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            {counts.total === 0
                                ? t('media.subtitle.empty')
                                : t(
                                      counts.total === 1
                                          ? 'media.subtitle.countOne'
                                          : 'media.subtitle.countMany',
                                      { count: counts.total },
                                  )}
                        </p>
                    </div>

                    <Button
                        type="button"
                        onClick={openAdd}
                        aria-haspopup="dialog"
                        aria-expanded={addOpen}
                        className="glow-primary self-start hover:bg-primary/90 sm:self-auto"
                    >
                        <Plus aria-hidden className="h-4 w-4" />
                        {t('media.actions.add')}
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
                            aria-label={t('media.flash.dismiss')}
                            className="-m-1 shrink-0 rounded-full p-1 opacity-80 transition-opacity outline-none hover:opacity-100 focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
                        >
                            <X aria-hidden className="h-4 w-4" />
                        </button>
                    </div>
                )}

                {hero !== null && hasEntries && !hasActiveFilters(filters) && (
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

                {!hasEntries ? (
                    <EmptyState
                        hasFilters={hasFilters}
                        onReset={resetFilters}
                        onAdd={openAdd}
                    />
                ) : (
                    <div>
                        {view === 'grid' ? (
                            <GridView {...paginatedProps} />
                        ) : view === 'shelf' ? (
                            <ShelfView {...paginatedProps} />
                        ) : view === 'list' ? (
                            <ListView {...paginatedProps} />
                        ) : (
                            <ConsoleView
                                shelves={shelves}
                                onSelect={setSelectedId}
                                onIncrement={handleIncrement}
                                pendingIncrementIds={pendingIncrements}
                                selectedId={selectedId}
                                onSeeAll={seeAll}
                            />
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
    const { t } = useTranslation();
    const Icon = hasFilters ? SearchX : LibraryBig;

    return (
        <div className="animate-in rounded-2xl border border-dashed border-border bg-card/60 px-6 py-14 text-center fade-in-0 motion-reduce:animate-none">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/15 text-primary">
                <Icon aria-hidden className="h-6 w-6" />
            </div>
            <h2 className="text-lg font-bold text-foreground">
                {hasFilters
                    ? t('media.empty.noMatch.title')
                    : t('media.empty.library.title')}
            </h2>
            <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
                {hasFilters
                    ? t('media.empty.noMatch.description')
                    : t('media.empty.library.description')}
            </p>
            <div className="mt-5 flex justify-center">
                {hasFilters ? (
                    <Button
                        type="button"
                        variant="outline"
                        onClick={onReset}
                        className="border-border bg-card focus-visible:ring-2 focus-visible:ring-ring"
                    >
                        {t('media.empty.clearFilters')}
                    </Button>
                ) : (
                    <Button
                        type="button"
                        onClick={onAdd}
                        className="focus-visible:ring-2 focus-visible:ring-ring"
                    >
                        <Plus aria-hidden className="h-4 w-4" />
                        {t('media.actions.add')}
                    </Button>
                )}
            </div>
        </div>
    );
}
