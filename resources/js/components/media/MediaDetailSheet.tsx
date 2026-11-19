import { router } from '@inertiajs/react';
import { Loader2, RefreshCw, Star, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import RichTextEditor from '@/components/freelance/YooptaEditor';
import MediaDeleteDialog from '@/components/media/MediaDeleteDialog';
import MediaDetailFields from '@/components/media/MediaDetailFields';
import MediaDetailFooter from '@/components/media/MediaDetailFooter';
import MediaDetailSummary from '@/components/media/MediaDetailSummary';
import MediaNotes from '@/components/media/MediaNotes';
import MediaSessions from '@/components/media/MediaSessions';
import MediaTagsInput from '@/components/media/MediaTagsInput';
import { yooptaToText } from '@/components/tasks/yoopta';
import { Button } from '@/components/ui/button';
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetHeader,
    SheetTitle,
} from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { csrfHeaders } from '@/lib/csrf';
import { cn } from '@/lib/utils';
import media from '@/routes/media';
import type {
    MediaEntryDetail,
    MediaFlashProps,
    MediaOption,
    MediaReviewAutosave,
    MediaStatusValue,
} from '@/types/media';
import type { YooptaValue } from '@/types/personal';
import ProgressControl from './ProgressControl';
import RatingInput from './RatingInput';

interface MediaDetailSheetProps {
    open: boolean;
    entryId: number | null;
    statuses: MediaOption<MediaStatusValue>[];
    onClose: () => void;
    /** Tells the page that the sheet already showed this flash. */
    onFlashConsumed: (flash: MediaFlashProps) => void;
}

/**
 * Detail sheet of a library entry.
 *
 * The sheet fetches its own detail on open so the index payload stays light;
 * every write goes through Inertia (`patch`/`post`/`delete`) and the page
 * props refresh from the redirect. Only deleting closes the sheet.
 */
export default function MediaDetailSheet({
    open,
    entryId,
    statuses,
    onClose,
    onFlashConsumed,
}: MediaDetailSheetProps) {
    return (
        <Sheet
            open={open}
            onOpenChange={(next) => {
                if (!next) {
                    onClose();
                }
            }}
        >
            <SheetContent
                side="right"
                className="w-full gap-0 border-border bg-background p-0 sm:max-w-xl"
            >
                {entryId === null ? (
                    <SheetTitle className="sr-only">
                        Detalle de la obra
                    </SheetTitle>
                ) : (
                    <MediaDetailPane
                        key={entryId}
                        entryId={entryId}
                        statuses={statuses}
                        onClose={onClose}
                        onFlashConsumed={onFlashConsumed}
                    />
                )}
            </SheetContent>
        </Sheet>
    );
}

interface MediaDetailPaneProps {
    entryId: number;
    statuses: MediaOption<MediaStatusValue>[];
    onClose: () => void;
    onFlashConsumed: (flash: MediaFlashProps) => void;
}

/** Editable copy of the detail payload; `null` until the fetch resolves. */
interface MediaDraft {
    title: string;
    creator: string;
    synopsis: string;
    status: MediaStatusValue;
    /** Total of the progress bar in its string form; `''` means no total. */
    progressTotal: string;
    rating: number | null;
    favorite: boolean;
    /** Tag names, not ids: the API resolves them per user on save. */
    tags: string[];
    review: YooptaValue;
}

/**
 * JSON-safe form value. Inertia serializes the payload with `FormData`, and
 * the Yoopta block map carries `unknown` values the request type rejects.
 */
type FormValue =
    | string
    | number
    | boolean
    | null
    | undefined
    | FormValue[]
    | { [key: string]: FormValue };

function toFormValue(value: unknown): FormValue {
    if (value === null || value === undefined) {
        return null;
    }

    if (
        typeof value === 'string' ||
        typeof value === 'number' ||
        typeof value === 'boolean'
    ) {
        return value;
    }

    if (Array.isArray(value)) {
        return value.map(toFormValue);
    }

    if (typeof value === 'object') {
        return Object.fromEntries(
            Object.entries(value as Record<string, unknown>).map(
                ([key, entry]) => [key, toFormValue(entry)],
            ),
        );
    }

    return null;
}

/**
 * Pause between the last keystroke and the autosave request.
 *
 * Long enough that a normal sentence is one write instead of one per word,
 * short enough that closing the sheet right after typing is rare.
 */
const REVIEW_AUTOSAVE_DELAY = 900;

/**
 * Review as the API stores it: an empty document means "no review", so it is
 * sent as `null`, exactly like the explicit save does.
 */
function reviewPayload(value: YooptaValue): YooptaValue | null {
    return yooptaToText(value) === '' ? null : value;
}

/** Comparable form of a review value, used to skip writes that change nothing. */
function reviewSignature(value: YooptaValue): string {
    return JSON.stringify(reviewPayload(value));
}

function draftFromEntry(entry: MediaEntryDetail): MediaDraft {
    return {
        title: entry.title,
        creator: entry.creator ?? '',
        synopsis: entry.synopsis ?? '',
        status: entry.status,
        progressTotal:
            entry.progress_total === null ? '' : String(entry.progress_total),
        rating: entry.rating,
        favorite: entry.favorite,
        tags: entry.tags.map((tag) => tag.name),
        review: entry.review,
    };
}

/**
 * Parses the total of the draft. An empty (or unparsable) field means the
 * entry has no total, which the API accepts as `null`.
 */
function totalFromDraft(value: string): number | null {
    if (value.trim() === '') {
        return null;
    }

    const parsed = Number.parseInt(value, 10);

    return Number.isNaN(parsed) ? null : parsed;
}

/**
 * Background refresh after a write.
 *
 * `detail` is replaced wholesale, so progress counters, unit labels and the
 * derived dates always come from the server. The editable draft only takes
 * the fields the server owns among its inputs (`status`): the review, rating,
 * favorite, title, creator, synopsis, tags and progress total stay exactly as
 * the user left them, otherwise a progress bump would silently throw away a
 * typed review or an unsaved total.
 */
function mergeServerFields(
    draft: MediaDraft,
    entry: MediaEntryDetail,
): MediaDraft {
    return { ...draft, status: entry.status };
}

/**
 * Background refresh after a repeat.
 *
 * The server snapshots the finished cycle and resets only the fields that
 * belong to it: status, rating, review and progress total. The rest of the
 * draft (title, creator, synopsis, favorite) is untouched by the action, so
 * unsaved edits to those inputs survive the new cycle. A full reseed would
 * silently drop them.
 */
function mergeRepeatedFields(
    draft: MediaDraft,
    entry: MediaEntryDetail,
): MediaDraft {
    return {
        ...draft,
        status: entry.status,
        rating: entry.rating,
        review: entry.review,
        progressTotal:
            entry.progress_total === null ? '' : String(entry.progress_total),
    };
}

/**
 * Loaded body of the sheet. It mounts per entry (and unmounts when the sheet
 * closes), so the draft is seeded once per entry and never re-seeded by a
 * background refresh.
 */
function MediaDetailPane({
    entryId,
    statuses,
    onClose,
    onFlashConsumed,
}: MediaDetailPaneProps) {
    const [detail, setDetail] = useState<MediaEntryDetail | null>(null);
    const [draft, setDraft] = useState<MediaDraft | null>(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [refreshError, setRefreshError] = useState<string | null>(null);
    const [reloadToken, setReloadToken] = useState(0);
    const [saving, setSaving] = useState(false);
    const [repeating, setRepeating] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [deleteError, setDeleteError] = useState<string | null>(null);
    const [noteBusy, setNoteBusy] = useState(false);
    const [notice, setNotice] = useState<string | null>(null);
    const [formError, setFormError] = useState<string | null>(null);
    const [titleError, setTitleError] = useState<string | null>(null);
    const [autosave, setAutosave] = useState<MediaReviewAutosave>('idle');

    // Every write shares this flag: a save cannot start while the sheet is
    // refreshing or repeating, and the repeat cannot start during a save. The
    // notes section reports its own writes through `noteBusy`.
    const busy = saving || refreshing || repeating || noteBusy;

    // Distinguishes the first load from a background refresh: only the first
    // one may replace the body with the error panel.
    const loadedRef = useRef(false);

    // Set by the repeat action: a new cycle clears rating, review and progress
    // on the server, so the next refresh has to sync those fields once.
    const reseedRef = useRef(false);

    /**
     * Review autosave.
     *
     * The latest editor value, the value the server confirmed and the value in
     * flight live in refs: the debounce timer, the queued send and the flush on
     * close all read them, so they never work from a render closure that is one
     * keystroke behind.
     */
    const reviewRef = useRef<YooptaValue | undefined>(undefined);
    const reviewSavedRef = useRef<string | null>(null);
    const reviewQueueRef = useRef<{ value: YooptaValue } | null>(null);
    const autosaveTimerRef = useRef<number | null>(null);
    const autosaveInFlightRef = useRef(false);

    /**
     * Invalidates whatever the autosave is doing.
     *
     * Bumped by every write that owns the review (explicit save, repeat,
     * delete), by the reseed and by the unmount flush. A response from an
     * older generation must not touch the state: applying it would move the
     * saved baseline back, and its queued value would resurrect a review the
     * newer write already cleared.
     */
    const autosaveGenerationRef = useRef(0);
    const autosaveAbortRef = useRef<AbortController | null>(null);

    // Set when the entry is being deleted: the cleanup flush would otherwise
    // patch a row that no longer exists.
    const discardAutosaveRef = useRef(false);

    // Mirrors `busy` for the timer callbacks: a debounce that fires during a
    // note or repeat write waits instead of interleaving two writes. Autosave
    // itself is not part of `busy`, otherwise the editor would go read-only
    // between keystrokes.
    const busyRef = useRef(busy);

    useEffect(() => {
        busyRef.current = busy;
    }, [busy]);

    const cancelAutosave = () => {
        if (autosaveTimerRef.current !== null) {
            window.clearTimeout(autosaveTimerRef.current);
            autosaveTimerRef.current = null;
        }
    };

    /**
     * Drops the debounce, the queued value and the request in flight, so the
     * next send starts from the current document instead of a stale one.
     *
     * The abort is best effort — the server may already have the request — so
     * the generation counter is the real guard: late `then`/`catch`/`finally`
     * callbacks of an invalidated send are no-ops.
     */
    const invalidateAutosave = (): void => {
        autosaveGenerationRef.current += 1;
        cancelAutosave();
        reviewQueueRef.current = null;
        autosaveInFlightRef.current = false;
        autosaveAbortRef.current?.abort();
        autosaveAbortRef.current = null;
    };

    /**
     * Writes the given review, and only the review, over the autosave endpoint.
     *
     * The response body is not merged anywhere: the editor already holds the
     * value, and `updated_at` moves on notes and progress too, so it cannot be
     * used as the "saved" signal. A 2xx is.
     *
     * `force` marks the unmount flush, which must not wait for another write
     * and is the only send allowed to use `keepalive`: that flag lets the
     * request outlive a closing sheet, but browsers cap keepalive bodies at
     * ~64 KiB, so a longer review would be rejected outright. Debounced and
     * queued sends therefore use a plain fetch, with the document held in the
     * editor until a 2xx arrives.
     */
    const sendReview = (value: YooptaValue, force = false): void => {
        const payload = reviewPayload(value);
        const signature = reviewSignature(value);

        if (autosaveInFlightRef.current) {
            // Always keep the newest value, even when it matches the one in
            // flight: reverting to it is a real correction (an undo), and the
            // queued send is skipped below if it already matches the baseline.
            reviewQueueRef.current = { value };

            return;
        }

        // Another write owns the sheet (explicit save, repeat, notes): keep the
        // debounce alive instead of interleaving two writes. The retry sends
        // the newest value from the ref, not the one that triggered it.
        if (!force && busyRef.current) {
            scheduleAutosave();

            return;
        }

        if (signature === reviewSavedRef.current) {
            setAutosave('idle');

            return;
        }

        const generation = autosaveGenerationRef.current;
        const controller = new AbortController();

        autosaveAbortRef.current = controller;
        autosaveInFlightRef.current = true;
        setAutosave('saving');

        fetch(media.review(entryId).url, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
                ...csrfHeaders(),
            },
            credentials: 'same-origin',
            keepalive: force,
            signal: controller.signal,
            body: JSON.stringify({ review: payload }),
        })
            .then((response) => {
                // The document was replaced under this request (save, repeat,
                // reseed, delete): its answer describes an older editor.
                if (generation !== autosaveGenerationRef.current) {
                    return;
                }

                if (!response.ok) {
                    throw new Error(String(response.status));
                }

                reviewSavedRef.current = signature;
                setAutosave('saved');
            })
            .catch(() => {
                if (generation !== autosaveGenerationRef.current) {
                    return;
                }

                // The baseline is untouched, so the next keystroke retries
                // with the whole document instead of only the delta.
                setAutosave('error');
            })
            .finally(() => {
                if (generation !== autosaveGenerationRef.current) {
                    return;
                }

                autosaveInFlightRef.current = false;
                autosaveAbortRef.current = null;

                const queued = reviewQueueRef.current;
                reviewQueueRef.current = null;

                if (queued !== null) {
                    sendReview(queued.value);
                }
            });
    };

    const flushAutosave = (force: boolean) => {
        const value = reviewRef.current;

        if (value === undefined) {
            return;
        }

        sendReview(value, force);
    };

    const scheduleAutosave = () => {
        cancelAutosave();
        autosaveTimerRef.current = window.setTimeout(() => {
            autosaveTimerRef.current = null;
            flushAutosave(false);
        }, REVIEW_AUTOSAVE_DELAY);
    };

    /**
     * Sets the autosave baseline to the document the editor is showing.
     *
     * Called on the first load and when a new cycle clears the review on the
     * server: from there on, any difference is a real edit the debounce has to
     * persist.
     */
    const seedReview = (value: YooptaValue) => {
        // The server just replaced the document (first load or a new cycle):
        // an autosave from the previous one is stale, even if it is in flight.
        invalidateAutosave();
        reviewRef.current = value;
        reviewSavedRef.current = reviewSignature(value);
        setAutosave('idle');
    };

    useEffect(() => {
        const controller = new AbortController();

        fetch(media.show(entryId).url, {
            headers: { Accept: 'application/json' },
            credentials: 'same-origin',
            signal: controller.signal,
        })
            .then((response) => {
                if (!response.ok) {
                    throw new Error(String(response.status));
                }

                return response.json() as Promise<{ data: MediaEntryDetail }>;
            })
            .then((payload) => {
                if (controller.signal.aborted) {
                    return;
                }

                loadedRef.current = true;
                setDetail(payload.data);

                const reseed = reseedRef.current;

                setDraft((current) =>
                    current === null
                        ? draftFromEntry(payload.data)
                        : reseed
                          ? mergeRepeatedFields(current, payload.data)
                          : mergeServerFields(current, payload.data),
                );

                // The editor shows the server document on the first load and
                // after a new cycle, which clears the review: the autosave
                // baseline follows it. Any other refresh leaves the editor (and
                // therefore the pending autosave) alone.
                if (reviewRef.current === undefined || reseed) {
                    seedReview(payload.data.review);
                }

                reseedRef.current = false;
                setLoadError(null);
                setRefreshError(null);
            })
            .catch(() => {
                if (controller.signal.aborted) {
                    // A newer reload owns the flag: let it read the reset
                    // fields from its own response.
                    return;
                }

                // The flag is one-shot: a failed repeat refresh must not make a
                // later, unrelated refresh reset fields the user has typed
                // since.
                reseedRef.current = false;

                if (loadedRef.current) {
                    setRefreshError(
                        'No se pudo actualizar la ficha. Los datos en pantalla siguen siendo válidos.',
                    );

                    return;
                }

                setLoadError(
                    'No se pudo cargar la obra. Revisa la conexión e inténtalo de nuevo.',
                );
            })
            .finally(() => {
                if (!controller.signal.aborted) {
                    setLoading(false);
                    setRefreshing(false);
                }
            });

        return () => controller.abort();
        // `seedReview` only reads and writes refs and state setters: it does
        // not need to re-run the fetch when it is re-created.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [entryId, reloadToken]);

    // A saved notice clears itself; the sheet is long-lived while open.
    useEffect(() => {
        if (notice === null) {
            return;
        }

        const timer = window.setTimeout(() => setNotice(null), 4000);

        return () => window.clearTimeout(timer);
    }, [notice]);

    // "Guardado" is confirmation, not a state of the editor: it fades so the
    // footer goes back to silence while the sheet stays open.
    useEffect(() => {
        if (autosave !== 'saved') {
            return;
        }

        const timer = window.setTimeout(() => setAutosave('idle'), 4000);

        return () => window.clearTimeout(timer);
    }, [autosave]);

    // Closing the sheet unmounts the pane, so Escape right after a keystroke
    // would otherwise drop the last sentence. Invalidate first — a request in
    // flight belongs to the editor that is going away — then flush the newest
    // document; the send is `keepalive`, which survives the unmount.
    useEffect(() => {
        return () => {
            invalidateAutosave();

            if (!discardAutosaveRef.current) {
                flushAutosave(true);
            }
        };
        // The cleanup lives for the whole mount on purpose: the refs it reads
        // are the only state that has to be current.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    /** Background reload after a write: keeps the body on screen. */
    const refresh = () => {
        setRefreshing(true);
        setRefreshError(null);
        setReloadToken((token) => token + 1);
    };

    const retry = () => {
        setLoadError(null);
        setRefreshError(null);
        setLoading(true);
        setReloadToken((token) => token + 1);
    };

    const patchDraft = (patch: Partial<MediaDraft>) => {
        setDraft((current) =>
            current === null ? current : { ...current, ...patch },
        );
        setFormError(null);

        if (patch.title !== undefined) {
            setTitleError(null);
        }
    };

    /**
     * Records a keystroke in the review.
     *
     * The draft (and the editor) keeps the value; the ref and the debounce are
     * what the autosave sends, which is why the request never resends the rest
     * of the sheet and never waits for the explicit save.
     */
    const changeReview = (review: YooptaValue) => {
        reviewRef.current = review;
        patchDraft({ review });

        // Yoopta also emits for caret moves and for an undo that lands back on
        // the stored document: nothing to persist, so the footer stays quiet
        // instead of flashing "Guardando…" for a request it would skip.
        if (
            !autosaveInFlightRef.current &&
            reviewSignature(review) === reviewSavedRef.current
        ) {
            cancelAutosave();
            setAutosave('idle');

            return;
        }

        setAutosave('pending');
        scheduleAutosave();
    };

    /**
     * Marks the page flash of a write the sheet already confirmed in its
     * footer as seen, so the same success copy does not show twice once the
     * sheet closes.
     */
    const consumeFlash = (flash: unknown) => {
        const payload = flash as MediaFlashProps | undefined;

        if (payload?.success != null || payload?.error != null) {
            onFlashConsumed(payload);
        }
    };

    /**
     * Confirms a note write in the sheet: the flash of the redirect is marked
     * as seen and the detail reloads so the list reflects the upsert/delete.
     */
    const noteChanged = (flash: unknown, message: string) => {
        consumeFlash(flash);
        setNotice(message);
        refresh();
    };

    const save = () => {
        if (draft === null || busy) {
            return;
        }

        const title = draft.title.trim();

        if (title === '') {
            setTitleError('El título no puede quedar vacío.');
            document.getElementById('media-detail-title')?.focus();

            return;
        }

        const creator = draft.creator.trim();
        const synopsis = draft.synopsis.trim();
        const review = reviewPayload(draft.review);

        const payload: Record<string, FormValue> = {
            title,
            creator: creator === '' ? null : creator,
            synopsis: synopsis === '' ? null : synopsis,
            status: draft.status,
            rating: draft.rating,
            favorite: draft.favorite,
            progress_total: totalFromDraft(draft.progressTotal),
            tags: draft.tags,
            review: review === null ? null : toFormValue(review),
        };

        setSaving(true);
        setFormError(null);
        setTitleError(null);

        // The full payload also carries the review, so a pending autosave
        // would only write the same document twice. Invalidating also makes a
        // late autosave response stale, so it cannot move the baseline back.
        invalidateAutosave();
        setAutosave('idle');

        router.patch(media.update(entryId).url, payload, {
            preserveScroll: true,
            preserveState: true,
            onSuccess: (page) => {
                consumeFlash(page.props.flash);
                setNotice('Cambios guardados.');
                // The server stored this document with the rest of the sheet:
                // an unchanged editor must not trigger another autosave.
                reviewSavedRef.current = reviewSignature(review);
                refresh();
            },
            onError: () => {
                setFormError('No se pudieron guardar los cambios.');
            },
            onFinish: () => setSaving(false),
        });
    };

    /**
     * Starts a new cycle of a finished work.
     *
     * The server snapshots the current run into `media_sessions` and resets
     * only its own fields; the refresh keeps the rest of the draft so unsaved
     * edits to the copy are not thrown away.
     */
    const repeat = () => {
        if (busy) {
            return;
        }

        setRepeating(true);
        setFormError(null);

        // The new cycle resets the review on the server, so a queued autosave
        // would write a document the action is about to clear, and a late
        // response would restore it. Invalidate both before the request.
        invalidateAutosave();
        setAutosave('idle');

        router.post(
            media.repeat(entryId).url,
            {},
            {
                // The sheet stays open (and keeps its state) to show the new
                // cycle in the history.
                preserveScroll: true,
                preserveState: true,
                onSuccess: (page) => {
                    consumeFlash(page.props.flash);
                    reseedRef.current = true;
                    setNotice('Nuevo ciclo iniciado.');
                    refresh();
                },
                onError: () => {
                    setFormError('No se pudo iniciar un nuevo ciclo.');
                },
                onFinish: () => setRepeating(false),
            },
        );
    };

    const destroy = () => {
        if (deleting || busy) {
            return;
        }

        setDeleting(true);
        setDeleteError(null);

        // The row is about to go away: a response from an autosave sent before
        // the delete would announce "saved" for a document that no longer has
        // a row, and the close flush is suppressed separately.
        invalidateAutosave();
        setAutosave('idle');

        router.delete(media.destroy(entryId).url, {
            preserveScroll: true,
            onSuccess: () => {
                // The redirect back to the index refreshes the page props;
                // the sheet only has to disappear. The row is gone, so the
                // close must not try to save the review.
                discardAutosaveRef.current = true;
                setConfirmOpen(false);
                onClose();
            },
            onError: () => {
                // The entry survived: resume the debounce so the invalidation
                // above does not drop a review the user just typed.
                scheduleAutosave();
                // The confirmation stays open so the user can retry or back
                // out without losing the context of what is being deleted.
                setDeleteError(
                    'No se pudo eliminar la obra. Inténtalo de nuevo.',
                );
            },
            onFinish: () => setDeleting(false),
        });
    };

    const openConfirm = () => {
        setDeleteError(null);
        setConfirmOpen(true);
    };

    const title = detail?.title ?? 'Detalle de la obra';
    const canRepeat = detail?.status === 'completed';
    const meta =
        loadError !== null
            ? 'No se pudo cargar la ficha.'
            : detail === null
              ? 'Cargando los datos de la biblioteca…'
              : [
                    detail.type_label,
                    detail.year === null ? null : String(detail.year),
                    detail.creator,
                ]
                    .filter((part): part is string => part !== null)
                    .join(' · ');

    return (
        <div className="flex min-h-0 flex-1 flex-col" aria-busy={busy}>
            <SheetHeader className="shrink-0 gap-1 border-b border-border px-4 py-4 pr-12">
                <SheetTitle className="line-clamp-2 text-lg leading-tight font-extrabold">
                    {title}
                </SheetTitle>
                <SheetDescription className="text-xs">{meta}</SheetDescription>
            </SheetHeader>

            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
                {loading && detail === null ? (
                    <DetailSkeleton />
                ) : loadError !== null && detail === null ? (
                    <div
                        role="alert"
                        className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm"
                    >
                        <p className="font-bold text-foreground">
                            No pudimos cargar la obra
                        </p>
                        <p className="mt-1 text-muted-foreground">
                            {loadError}
                        </p>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={retry}
                            disabled={loading}
                            className="mt-3 border-border bg-card"
                        >
                            {loading ? (
                                <Loader2
                                    aria-hidden
                                    className="h-3.5 w-3.5 animate-spin"
                                />
                            ) : (
                                <RefreshCw
                                    aria-hidden
                                    className="h-3.5 w-3.5"
                                />
                            )}
                            Reintentar
                        </Button>
                    </div>
                ) : detail !== null && draft !== null ? (
                    <div className="space-y-6">
                        <MediaDetailSummary detail={detail} />

                        {(canRepeat || detail.sessions.length > 0) && (
                            <MediaSessions
                                sessions={detail.sessions}
                                sessionCount={detail.session_count}
                                canRepeat={canRepeat}
                                repeating={repeating}
                                disabled={busy}
                                onRepeat={repeat}
                            />
                        )}

                        <MediaDetailFields
                            title={draft.title}
                            creator={draft.creator}
                            synopsis={draft.synopsis}
                            titleError={titleError}
                            disabled={busy}
                            onChange={patchDraft}
                        />

                        <MediaTagsInput
                            value={draft.tags}
                            onChange={(tags) => patchDraft({ tags })}
                            disabled={busy}
                        />

                        <section
                            className="space-y-2"
                            aria-labelledby="media-status-label"
                        >
                            <span
                                id="media-status-label"
                                className="text-[11px] font-black tracking-[0.18em] text-muted-foreground uppercase"
                            >
                                Estado
                            </span>
                            <div
                                role="group"
                                aria-labelledby="media-status-label"
                                className="grid grid-cols-2 gap-1 rounded-lg border border-border bg-card p-1 sm:grid-cols-4"
                            >
                                {statuses.map((option) => {
                                    const active =
                                        draft.status === option.value;

                                    return (
                                        <button
                                            key={option.value}
                                            type="button"
                                            onClick={() =>
                                                patchDraft({
                                                    status: option.value,
                                                })
                                            }
                                            aria-pressed={active}
                                            disabled={busy}
                                            className={cn(
                                                'h-8 rounded-md px-2 text-xs font-bold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none',
                                                active
                                                    ? 'bg-primary text-primary-foreground'
                                                    : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                                            )}
                                        >
                                            {option.label}
                                        </button>
                                    );
                                })}
                            </div>
                        </section>

                        <ProgressControl
                            entryId={detail.id}
                            current={detail.progress_current}
                            total={totalFromDraft(draft.progressTotal)}
                            totalValue={draft.progressTotal}
                            unitLabel={detail.unit_label}
                            percent={detail.progress_percent}
                            disabled={busy}
                            onTotalChange={(progressTotal) =>
                                patchDraft({ progressTotal })
                            }
                            onChanged={refresh}
                        />

                        <MediaNotes
                            entryId={detail.id}
                            type={detail.type}
                            progressUnit={detail.progress_unit}
                            current={detail.progress_current}
                            notes={detail.notes}
                            disabled={busy}
                            onBusyChange={setNoteBusy}
                            onChanged={noteChanged}
                        />

                        <RatingInput
                            value={draft.rating}
                            onChange={(rating) => patchDraft({ rating })}
                            disabled={busy}
                        />

                        <section
                            className="space-y-2"
                            aria-labelledby="media-review-label"
                        >
                            <span
                                id="media-review-label"
                                className="text-[11px] font-black tracking-[0.18em] text-muted-foreground uppercase"
                            >
                                Reseña
                            </span>
                            <RichTextEditor
                                key={entryId}
                                value={draft.review}
                                onChange={changeReview}
                                readOnly={busy}
                                className="min-h-32 border-border bg-card text-sm"
                            />
                        </section>

                        <Button
                            type="button"
                            variant="outline"
                            onClick={() =>
                                patchDraft({ favorite: !draft.favorite })
                            }
                            aria-pressed={draft.favorite}
                            disabled={busy}
                            className={cn(
                                'w-full justify-start border-border bg-card',
                                draft.favorite &&
                                    'border-primary/50 bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary',
                            )}
                        >
                            <Star
                                aria-hidden
                                className={cn(
                                    'h-4 w-4',
                                    draft.favorite && 'fill-primary',
                                )}
                            />
                            {draft.favorite
                                ? 'Está en favoritas'
                                : 'Marcar como favorita'}
                        </Button>

                        <div className="border-t border-border pt-3">
                            <Button
                                type="button"
                                variant="ghost"
                                onClick={openConfirm}
                                disabled={busy}
                                className="w-full justify-start text-destructive hover:bg-destructive/10 hover:text-destructive"
                            >
                                <Trash2 aria-hidden className="h-4 w-4" />
                                Eliminar obra
                            </Button>
                        </div>
                    </div>
                ) : null}
            </div>

            <MediaDetailFooter
                saving={saving}
                refreshing={refreshing}
                repeating={repeating}
                loading={loading}
                ready={detail !== null && draft !== null}
                busy={busy}
                autosave={autosave}
                formError={formError}
                refreshError={refreshError}
                notice={notice}
                onClose={onClose}
                onSave={save}
            />

            <MediaDeleteDialog
                open={confirmOpen}
                title={detail?.title ?? null}
                deleting={deleting}
                error={deleteError}
                onOpenChange={setConfirmOpen}
                onConfirm={destroy}
            />
        </div>
    );
}

/** Placeholder of the first load: same silhouette as the loaded sheet. */
function DetailSkeleton() {
    return (
        <div aria-busy="true" className="space-y-6">
            <span role="status" className="sr-only">
                Cargando la obra…
            </span>

            <div className="flex items-start gap-4" aria-hidden>
                <Skeleton className="h-36 w-24 shrink-0 rounded-xl" />
                <div className="flex-1 space-y-2">
                    <Skeleton className="h-5 w-20 rounded-full" />
                    <Skeleton className="h-3 w-40" />
                    <Skeleton className="h-3 w-28" />
                </div>
            </div>

            <div className="space-y-3" aria-hidden>
                <Skeleton className="h-3 w-16" />
                <Skeleton className="h-9 w-full" />
                <Skeleton className="h-9 w-full" />
                <Skeleton className="h-24 w-full" />
            </div>

            <div className="space-y-2" aria-hidden>
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-9 w-full" />
            </div>
        </div>
    );
}
