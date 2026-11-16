import { router } from '@inertiajs/react';
import {
    ExternalLink,
    Heart,
    Loader2,
    RefreshCw,
    Star,
    Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import RichTextEditor from '@/components/freelance/YooptaEditor';
import { CoverImage } from '@/components/media/MediaPoster';
import { formatDateLabel } from '@/components/media/shared';
import StatusBadge from '@/components/media/StatusBadge';
import { yooptaToText } from '@/components/tasks/yoopta';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetFooter,
    SheetHeader,
    SheetTitle,
} from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import media from '@/routes/media';
import type {
    MediaEntryDetail,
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
    onChanged: () => void;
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
    onChanged,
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
                        onChanged={onChanged}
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
    onChanged: () => void;
}

/** Editable copy of the detail payload; `null` until the fetch resolves. */
interface MediaDraft {
    title: string;
    creator: string;
    synopsis: string;
    status: MediaStatusValue;
    rating: number | null;
    favorite: boolean;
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
        rating: entry.rating,
        favorite: entry.favorite,
        review: entry.review,
    };
}

/**
 * Loaded body of the sheet. It mounts per entry (and unmounts when the sheet
 * closes), so the fetch effect starts from clean state on every open.
 */
function MediaDetailPane({
    entryId,
    statuses,
    onClose,
    onChanged,
}: MediaDetailPaneProps) {
    const [detail, setDetail] = useState<MediaEntryDetail | null>(null);
    const [draft, setDraft] = useState<MediaDraft | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [reloadToken, setReloadToken] = useState(0);
    const [saving, setSaving] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [notice, setNotice] = useState<string | null>(null);
    const [formError, setFormError] = useState<string | null>(null);

    // Each token bump refetches the detail after a write. The "already
    // loading" state keeps the body visible instead of flashing a skeleton.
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

                setDetail(payload.data);
                setDraft(draftFromEntry(payload.data));
                setError(null);
            })
            .catch(() => {
                if (controller.signal.aborted) {
                    return;
                }

                setError(
                    'No se pudo cargar la obra. Revisa la conexión e inténtalo de nuevo.',
                );
            })
            .finally(() => {
                if (!controller.signal.aborted) {
                    setLoading(false);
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

    const refresh = () => {
        setReloadToken((token) => token + 1);
        onChanged();
    };

    const patchDraft = (patch: Partial<MediaDraft>) => {
        setDraft((current) =>
            current === null ? current : { ...current, ...patch },
        );
        setFormError(null);
    };

    const save = () => {
        if (draft === null || saving) {
            return;
        }

        const title = draft.title.trim();

        if (title === '') {
            setFormError('El título no puede quedar vacío.');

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
            review:
                yooptaToText(draft.review) === ''
                    ? null
                    : toFormValue(draft.review),
        };

        setSaving(true);
        setFormError(null);

        router.patch(media.update(entryId).url, payload, {
            preserveScroll: true,
            preserveState: true,
            onSuccess: () => {
                setNotice('Cambios guardados.');
                refresh();
            },
            onError: () => {
                setFormError('No se pudieron guardar los cambios.');
            },
            onFinish: () => setSaving(false),
        });
    };

    const destroy = () => {
        if (deleting) {
            return;
        }

        setDeleting(true);

        router.delete(media.destroy(entryId).url, {
            preserveScroll: true,
            onSuccess: () => {
                // The redirect back to the index refreshes the page props;
                // the sheet only has to disappear.
                setConfirmOpen(false);
                onClose();
            },
            onFinish: () => setDeleting(false),
        });
    };

    const title = detail?.title ?? 'Detalle de la obra';
    const meta =
        error !== null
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
        <div className="flex min-h-0 flex-1 flex-col">
            <SheetHeader className="shrink-0 gap-1 border-b border-border px-4 py-4 pr-12">
                <SheetTitle className="line-clamp-2 text-lg leading-tight font-extrabold">
                    {title}
                </SheetTitle>
                <SheetDescription className="text-xs">{meta}</SheetDescription>
            </SheetHeader>

            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
                {loading && detail === null ? (
                    <DetailSkeleton />
                ) : error !== null ? (
                    <div
                        role="alert"
                        className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm"
                    >
                        <p className="font-bold text-foreground">
                            No pudimos cargar la obra
                        </p>
                        <p className="mt-1 text-muted-foreground">{error}</p>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setReloadToken((token) => token + 1)}
                            className="mt-3 border-border bg-card"
                        >
                            <RefreshCw aria-hidden className="h-3.5 w-3.5" />
                            Reintentar
                        </Button>
                    </div>
                ) : detail !== null && draft !== null ? (
                    <div className="space-y-6">
                        <div className="flex items-start gap-4">
                            <div className="group relative h-36 w-24 shrink-0 overflow-hidden rounded-xl border border-border bg-card shadow-lg shadow-black/30">
                                <CoverImage entry={detail} />
                            </div>

                            <div className="min-w-0 flex-1 space-y-2">
                                <div className="flex flex-wrap items-center gap-2">
                                    <StatusBadge
                                        status={detail.status}
                                        label={detail.status_label}
                                    />
                                    {detail.favorite && (
                                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-muted-foreground">
                                            <Heart
                                                aria-hidden
                                                className="h-3 w-3 fill-primary text-primary"
                                            />
                                            Favorita
                                        </span>
                                    )}
                                </div>

                                {detail.genres !== null &&
                                    detail.genres.length > 0 && (
                                        <p className="text-xs text-muted-foreground">
                                            {detail.genres.join(' · ')}
                                        </p>
                                    )}

                                {detail.external_url !== null && (
                                    <a
                                        href={detail.external_url}
                                        target="_blank"
                                        rel="noreferrer"
                                        aria-label={`Abrir la ficha en ${detail.external_source_label} (se abre en una pestaña nueva)`}
                                        className="inline-flex items-center gap-1 rounded-full border border-border bg-secondary px-2 py-0.5 text-[10px] font-black tracking-widest text-muted-foreground uppercase transition-colors outline-none hover:border-primary/50 hover:text-primary focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
                                    >
                                        {detail.external_source_label}
                                        <ExternalLink
                                            aria-hidden
                                            className="h-3 w-3"
                                        />
                                    </a>
                                )}

                                {detail.started_at !== null && (
                                    <p className="text-[11px] text-muted-foreground">
                                        Empezada el{' '}
                                        {formatDateLabel(detail.started_at)}
                                        {detail.finished_at === null
                                            ? ''
                                            : ` · Terminada el ${formatDateLabel(detail.finished_at)}`}
                                    </p>
                                )}
                            </div>
                        </div>

                        <section
                            className="space-y-3"
                            aria-labelledby="media-details-label"
                        >
                            <h3
                                id="media-details-label"
                                className="text-[11px] font-black tracking-[0.18em] text-muted-foreground uppercase"
                            >
                                Ficha
                            </h3>

                            <div className="space-y-1.5">
                                <Label
                                    htmlFor="media-detail-title"
                                    className="text-xs text-muted-foreground"
                                >
                                    Título
                                </Label>
                                <Input
                                    id="media-detail-title"
                                    value={draft.title}
                                    maxLength={255}
                                    onChange={(event) =>
                                        patchDraft({
                                            title: event.target.value,
                                        })
                                    }
                                    aria-required
                                    className="border-border bg-card"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <Label
                                    htmlFor="media-detail-creator"
                                    className="text-xs text-muted-foreground"
                                >
                                    Autoría
                                </Label>
                                <Input
                                    id="media-detail-creator"
                                    value={draft.creator}
                                    maxLength={255}
                                    onChange={(event) =>
                                        patchDraft({
                                            creator: event.target.value,
                                        })
                                    }
                                    className="border-border bg-card"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <Label
                                    htmlFor="media-detail-synopsis"
                                    className="text-xs text-muted-foreground"
                                >
                                    Sinopsis
                                </Label>
                                <Textarea
                                    id="media-detail-synopsis"
                                    value={draft.synopsis}
                                    rows={4}
                                    maxLength={20000}
                                    onChange={(event) =>
                                        patchDraft({
                                            synopsis: event.target.value,
                                        })
                                    }
                                    className="min-h-24 border-border bg-card"
                                />
                            </div>
                        </section>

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
                                            className={cn(
                                                'h-8 rounded-md px-2 text-xs font-bold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none',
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
                            total={detail.progress_total}
                            unitLabel={detail.unit_label}
                            percent={detail.progress_percent}
                            onChanged={refresh}
                        />

                        <RatingInput
                            value={draft.rating}
                            onChange={(rating) => patchDraft({ rating })}
                            disabled={saving}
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
                                value={draft.review}
                                onChange={(review) => patchDraft({ review })}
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
                                onClick={() => setConfirmOpen(true)}
                                className="w-full justify-start text-destructive hover:bg-destructive/10 hover:text-destructive"
                            >
                                <Trash2 aria-hidden className="h-4 w-4" />
                                Eliminar obra
                            </Button>
                        </div>
                    </div>
                ) : null}
            </div>

            <SheetFooter className="shrink-0 flex-row items-center justify-between gap-2 border-t border-border bg-card/60 px-4 py-3">
                <div
                    role="status"
                    aria-live="polite"
                    className="min-w-0 flex-1 text-xs font-bold text-primary"
                >
                    {saving ? (
                        <Skeleton className="h-3 w-24" />
                    ) : formError !== null ? (
                        <span className="text-destructive">{formError}</span>
                    ) : (
                        notice
                    )}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                    <Button
                        type="button"
                        variant="ghost"
                        onClick={onClose}
                        disabled={saving}
                    >
                        Cancelar
                    </Button>
                    <Button
                        type="button"
                        onClick={save}
                        disabled={
                            saving ||
                            detail === null ||
                            draft === null ||
                            loading
                        }
                        className="shadow-[0_0_18px_rgba(239,68,68,0.25)]"
                    >
                        {saving && (
                            <Loader2
                                aria-hidden
                                className="h-4 w-4 animate-spin"
                            />
                        )}
                        Guardar cambios
                    </Button>
                </div>
            </SheetFooter>

            <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
                <DialogContent className="border-border bg-card sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Eliminar obra</DialogTitle>
                        <DialogDescription>
                            Se eliminará «{detail?.title}» de tu biblioteca
                            junto con su reseña y su progreso. Esta acción no se
                            puede deshacer.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="gap-2">
                        <Button
                            type="button"
                            variant="ghost"
                            onClick={() => setConfirmOpen(false)}
                            disabled={deleting}
                        >
                            Cancelar
                        </Button>
                        <Button
                            type="button"
                            variant="destructive"
                            onClick={destroy}
                            disabled={deleting}
                        >
                            {deleting && (
                                <Loader2
                                    aria-hidden
                                    className="h-4 w-4 animate-spin"
                                />
                            )}
                            Eliminar
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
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
