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
import { cn } from '@/lib/utils';
import media from '@/routes/media';
import type {
    MediaEntryDetail,
    MediaFlashProps,
    MediaOption,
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
                setDraft((current) =>
                    current === null
                        ? draftFromEntry(payload.data)
                        : reseedRef.current
                          ? mergeRepeatedFields(current, payload.data)
                          : mergeServerFields(current, payload.data),
                );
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
    }, [entryId, reloadToken]);

    // A saved notice clears itself; the sheet is long-lived while open.
    useEffect(() => {
        if (notice === null) {
            return;
        }

        const timer = window.setTimeout(() => setNotice(null), 4000);

        return () => window.clearTimeout(timer);
    }, [notice]);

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

        const payload: Record<string, FormValue> = {
            title,
            creator: creator === '' ? null : creator,
            synopsis: synopsis === '' ? null : synopsis,
            status: draft.status,
            rating: draft.rating,
            favorite: draft.favorite,
            progress_total: totalFromDraft(draft.progressTotal),
            tags: draft.tags,
            review:
                yooptaToText(draft.review) === ''
                    ? null
                    : toFormValue(draft.review),
        };

        setSaving(true);
        setFormError(null);
        setTitleError(null);

        router.patch(media.update(entryId).url, payload, {
            preserveScroll: true,
            preserveState: true,
            onSuccess: (page) => {
                consumeFlash(page.props.flash);
                setNotice('Cambios guardados.');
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

        router.delete(media.destroy(entryId).url, {
            preserveScroll: true,
            onSuccess: () => {
                // The redirect back to the index refreshes the page props;
                // the sheet only has to disappear.
                setConfirmOpen(false);
                onClose();
            },
            onError: () => {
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
                                onChange={(review) => patchDraft({ review })}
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
