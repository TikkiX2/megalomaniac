import { router } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowLeft,
    Loader2,
    PenLine,
    Plus,
    Search,
    X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Badge } from '@/components/ui/badge';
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
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useTranslation } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import media from '@/routes/media';
import type {
    MediaCandidate,
    MediaOption,
    MediaSearchResponse,
    MediaTypeValue,
} from '@/types/media';
import type { MediaTranslate } from './shared';
import {
    formatCandidateMeta,
    sourceLabel,
    typeIcon,
    typePrimarySource,
    typeSourceHintKey,
} from './shared';

/** Debounce of the remote search: one request per pause, not per keystroke. */
const SEARCH_DEBOUNCE_MS = 350;

/** The endpoint rejects shorter queries with a 422, so never send them. */
const MIN_QUERY_LENGTH = 2;

type DialogMode = 'search' | 'manual';

/**
 * Form value accepted by Inertia. Candidate metadata is `unknown` on the wire,
 * so it is normalized before it reaches `router.post`.
 */
type FormValue =
    | string
    | number
    | boolean
    | null
    | undefined
    | FormValue[]
    | { [key: string]: FormValue };

interface ManualDraft {
    title: string;
    year: string;
    creator: string;
    synopsis: string;
    coverUrl: string;
}

const EMPTY_MANUAL: ManualDraft = {
    title: '',
    year: '',
    creator: '',
    synopsis: '',
    coverUrl: '',
};

/** Only these server errors have a field on the manual form. */
const MANUAL_FIELDS = new Set([
    'title',
    'year',
    'creator',
    'synopsis',
    'cover_url',
]);

type FieldErrors = Record<string, string>;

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

/** `null` for blank input, otherwise the trimmed value capped to `limit`. */
function clip(value: string | null, limit: number): string | null {
    if (value === null) {
        return null;
    }

    const trimmed = value.trim();

    return trimmed === '' ? null : trimmed.slice(0, limit);
}

/** A year outside the accepted range would turn the import into a 422. */
function normalizeYear(year: number | null): number | null {
    return year !== null && Number.isInteger(year) && year >= 1 && year <= 2100
        ? year
        : null;
}

/** Only http(s) images are useful in the library, and the server validates it. */
function normalizeCoverUrl(value: string | null): string | null {
    const url = clip(value, 2048);

    return url !== null && /^https?:\/\//i.test(url) ? url : null;
}

/**
 * Candidate payload: the canonical keys of the search endpoint, mapped to the
 * names `StoreMediaEntryRequest` validates (`source` → `external_source`,
 * `total_units` → `progress_total`).
 */
function candidatePayload(
    candidate: MediaCandidate,
): Record<string, FormValue> {
    const genres = candidate.genres
        .map((genre) => clip(genre, 60))
        .filter((genre): genre is string => genre !== null)
        .slice(0, 20);

    return {
        type: candidate.type,
        external_source: candidate.source,
        external_id: candidate.external_id,
        title: clip(candidate.title, 255) ?? '',
        original_title: clip(candidate.original_title, 255),
        year: normalizeYear(candidate.year),
        creator: clip(candidate.creator, 255),
        synopsis: clip(candidate.synopsis, 20000),
        cover_url: normalizeCoverUrl(candidate.cover_url),
        genres: genres.length > 0 ? genres : null,
        progress_total: candidate.total_units,
        progress_unit: candidate.progress_unit,
        metadata:
            Object.keys(candidate.metadata).length === 0
                ? null
                : toFormValue(candidate.metadata),
    };
}

function manualPayload(
    type: MediaTypeValue,
    draft: ManualDraft,
): Record<string, FormValue> {
    const year = draft.year.trim();

    return {
        type,
        external_source: 'manual',
        external_id: null,
        title: draft.title.trim(),
        year: year === '' ? null : Number(year),
        creator: clip(draft.creator, 255),
        synopsis: clip(draft.synopsis, 20000),
        cover_url: normalizeCoverUrl(draft.coverUrl),
    };
}

function candidateKey(candidate: MediaCandidate): string {
    return `${candidate.source}:${candidate.external_id}`;
}

/**
 * Library URL the dialog was opened from.
 *
 * The server validates it against the `/multimedia` prefix and redirects there
 * after a store, so the filters and search of the page survive the visit.
 */
function currentReturnTo(): string {
    return `${window.location.pathname}${window.location.search}`;
}

function fieldId(field: string): string {
    return `media-add-${field.replaceAll('_', '-')}`;
}

function firstMessage(errors: FieldErrors, fallback: string): string {
    return Object.values(errors)[0] ?? fallback;
}

/** "TMDB no respondió; podés cargarla a mano." with one or several sources. */
function failedSourcesMessage(sources: string[], t: MediaTranslate): string {
    const unique = [...new Set(sources)];

    if (unique.length === 0) {
        return '';
    }

    if (unique.length === 1) {
        return t('media.add.failedOne', { source: unique[0] });
    }

    const joiner = t('media.add.sourcesJoiner');
    const names = `${unique.slice(0, -1).join(', ')} ${joiner} ${unique.at(-1)}`;

    return t('media.add.failedMany', { sources: names });
}

interface AddMediaDialogProps {
    open: boolean;
    types: MediaOption<MediaTypeValue>[];
    /** Active library tab, so the dialog opens on the type being looked at. */
    defaultType: MediaTypeValue;
    onOpenChange: (open: boolean) => void;
}

/**
 * Two-step add flow of the library.
 *
 * The search step queries `/multimedia/buscar` with a 350 ms debounce and
 * aborts the previous request, so a slow provider can never overwrite the
 * results of a newer query. The manual step posts the same endpoint with
 * `external_source: 'manual'` when the work is not in any source.
 */
export default function AddMediaDialog({
    open,
    types,
    defaultType,
    onOpenChange,
}: AddMediaDialogProps) {
    const { t } = useTranslation();
    const [mode, setMode] = useState<DialogMode>('search');
    const [type, setType] = useState<MediaTypeValue>(defaultType);
    const [query, setQuery] = useState('');
    const [results, setResults] = useState<MediaCandidate[]>([]);
    const [failedSources, setFailedSources] = useState<string[]>([]);
    const [loading, setLoading] = useState(false);
    const [searched, setSearched] = useState(false);
    const [searchError, setSearchError] = useState<string | null>(null);
    const [submittingKey, setSubmittingKey] = useState<string | null>(null);
    const [submittingManual, setSubmittingManual] = useState(false);
    const [formError, setFormError] = useState<string | null>(null);
    const [errors, setErrors] = useState<FieldErrors>({});
    const [manual, setManual] = useState<ManualDraft>(EMPTY_MANUAL);

    const abortRef = useRef<AbortController | null>(null);
    const timerRef = useRef<number | null>(null);

    /** Drops the pending debounce and the request in flight, if any. */
    const cancelSearch = useCallback(() => {
        if (timerRef.current !== null) {
            window.clearTimeout(timerRef.current);
            timerRef.current = null;
        }

        abortRef.current?.abort();
        abortRef.current = null;
    }, []);

    // A close or unmount must not leave a request running that repaints a
    // dialog nobody is looking at.
    useEffect(() => cancelSearch, [cancelSearch]);

    /**
     * Schedules one remote search.
     *
     * Every call cancels the previous one first: a slow provider can never
     * overwrite the results of a newer query. Short queries never reach the
     * endpoint, which would answer 422.
     */
    const runSearch = (nextType: MediaTypeValue, nextQuery: string) => {
        cancelSearch();

        const term = nextQuery.trim();

        if (term.length < MIN_QUERY_LENGTH) {
            setLoading(false);
            setResults([]);
            setFailedSources([]);
            setSearched(false);
            setSearchError(null);

            return;
        }

        setLoading(true);
        setSearchError(null);
        setFormError(null);

        timerRef.current = window.setTimeout(() => {
            timerRef.current = null;

            const controller = new AbortController();
            abortRef.current = controller;

            const params = new URLSearchParams({
                type: nextType,
                q: term,
            });

            fetch(`${media.search().url}?${params.toString()}`, {
                headers: { Accept: 'application/json' },
                credentials: 'same-origin',
                signal: controller.signal,
            })
                .then((response) => {
                    if (!response.ok) {
                        throw new Error(String(response.status));
                    }

                    return response.json() as Promise<MediaSearchResponse>;
                })
                .then((payload) => {
                    if (controller.signal.aborted) {
                        return;
                    }

                    setResults(payload.candidates);
                    setFailedSources(payload.failed_sources);
                    setSearched(true);
                })
                .catch((error: unknown) => {
                    if (controller.signal.aborted) {
                        return;
                    }

                    const status = error instanceof Error ? error.message : '';

                    setResults([]);
                    setFailedSources([]);
                    setSearched(false);
                    setSearchError(
                        status === '419'
                            ? t('media.add.errors.sessionExpired')
                            : status === '422'
                              ? t('media.add.errors.invalidSearch')
                              : status === '429'
                                ? t('media.add.errors.rateLimited')
                                : t('media.add.errors.searchFailed'),
                    );
                })
                .finally(() => {
                    if (!controller.signal.aborted) {
                        setLoading(false);
                    }
                });
        }, SEARCH_DEBOUNCE_MS);
    };

    const changeQuery = (value: string) => {
        setQuery(value);
        runSearch(type, value);
    };

    const changeType = (value: string) => {
        const option = types.find((candidate) => candidate.value === value);

        if (option === undefined) {
            return;
        }

        // The old hits belong to the previous source; the new search runs with
        // the same query as soon as it is long enough.
        setType(option.value);
        setResults([]);
        setFailedSources([]);
        setSearched(false);
        setSearchError(null);
        setFormError(null);
        setErrors({});

        // In manual mode there is no list to refresh; the next switch back to
        // search runs the query with the new type.
        if (mode === 'search') {
            runSearch(option.value, query);
        } else {
            cancelSearch();
        }
    };

    const switchMode = (next: DialogMode) => {
        setMode(next);
        setErrors({});
        setFormError(null);
        setSearchError(null);

        if (next === 'manual') {
            cancelSearch();
            setLoading(false);

            return;
        }

        // Coming back from the manual form: the query survived, so search it
        // again instead of leaving the previous list frozen on screen.
        runSearch(type, query);
    };

    const loadManually = (title: string) => {
        setManual({ ...EMPTY_MANUAL, title });
        switchMode('manual');
    };

    const patchManual = (patch: Partial<ManualDraft>) => {
        setManual((current) => ({ ...current, ...patch }));
        setFormError(null);

        const [touched] = Object.keys(patch);

        if (touched === undefined) {
            return;
        }

        const field = touched === 'coverUrl' ? 'cover_url' : touched;

        setErrors((current) => {
            if (current[field] === undefined) {
                return current;
            }

            const next = { ...current };
            delete next[field];

            return next;
        });
    };

    const stored = () => {
        cancelSearch();
        onOpenChange(false);
    };

    const handleOpenChange = (next: boolean) => {
        if (!next) {
            cancelSearch();
            setLoading(false);
        }

        onOpenChange(next);
    };

    const submitCandidate = (candidate: MediaCandidate) => {
        if (submittingKey !== null || submittingManual) {
            return;
        }

        setSubmittingKey(candidateKey(candidate));
        setFormError(null);
        setErrors({});

        router.post(
            media.store().url,
            { ...candidatePayload(candidate), return_to: currentReturnTo() },
            {
                preserveScroll: true,
                onSuccess: stored,
                onError: (serverErrors) => {
                    setErrors(serverErrors);
                    setFormError(
                        firstMessage(
                            serverErrors,
                            t('media.add.errors.addFailed'),
                        ),
                    );
                },
                onFinish: () => setSubmittingKey(null),
            },
        );
    };

    const submitManual = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (submittingManual || submittingKey !== null) {
            return;
        }

        const nextErrors: FieldErrors = {};
        const title = manual.title.trim();

        if (title === '') {
            nextErrors.title = t('media.add.errors.titleRequired');
        }

        const yearText = manual.year.trim();
        const year = yearText === '' ? null : Number(yearText);

        if (
            year !== null &&
            (!Number.isInteger(year) || year < 1 || year > 2100)
        ) {
            nextErrors.year = t('media.add.errors.yearRange');
        }

        const cover = manual.coverUrl.trim();

        if (cover !== '' && !/^https?:\/\//i.test(cover)) {
            nextErrors.cover_url = t('media.add.errors.coverUrl');
        }

        setErrors(nextErrors);
        setFormError(null);

        const invalid = Object.keys(nextErrors);

        if (invalid.length > 0) {
            document.getElementById(fieldId(invalid[0]))?.focus();

            return;
        }

        setSubmittingManual(true);

        router.post(
            media.store().url,
            { ...manualPayload(type, manual), return_to: currentReturnTo() },
            {
                preserveScroll: true,
                onSuccess: stored,
                onError: (serverErrors) => {
                    setErrors(serverErrors);

                    const unmapped = Object.entries(serverErrors).find(
                        ([field]) => !MANUAL_FIELDS.has(field),
                    );

                    setFormError(
                        unmapped?.[1] ??
                            (Object.keys(serverErrors).length === 0
                                ? t('media.add.errors.addFailed')
                                : null),
                    );

                    const firstInvalid = Object.keys(serverErrors).find(
                        (field) => MANUAL_FIELDS.has(field),
                    );

                    if (firstInvalid !== undefined) {
                        document.getElementById(fieldId(firstInvalid))?.focus();
                    }
                },
                onFinish: () => setSubmittingManual(false),
            },
        );
    };

    const source = sourceLabel[typePrimarySource[type]];
    const term = query.trim();
    const busy = submittingKey !== null || submittingManual;

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogContent className="flex max-h-[92dvh] w-full flex-col gap-0 overflow-hidden border-border bg-background p-0 sm:max-w-2xl">
                <DialogHeader className="shrink-0 gap-1 border-b border-border px-5 py-4 pr-14 text-left">
                    <DialogTitle className="text-lg font-extrabold tracking-tight text-foreground">
                        {t('media.actions.add')}
                    </DialogTitle>
                    <DialogDescription className="text-xs">
                        {mode === 'search'
                            ? t('media.add.description.search')
                            : t('media.add.description.manual')}
                    </DialogDescription>
                </DialogHeader>

                <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
                    <div className="space-y-1.5 sm:max-w-xs">
                        <Label
                            htmlFor="media-add-type"
                            className="text-xs text-muted-foreground"
                        >
                            {t('media.fields.type')}
                        </Label>
                        <Select value={type} onValueChange={changeType}>
                            <SelectTrigger
                                id="media-add-type"
                                className="border-border bg-card"
                            >
                                <SelectValue
                                    placeholder={t('media.add.typePlaceholder')}
                                />
                            </SelectTrigger>
                            <SelectContent className="border-border bg-card">
                                {types.map((option) => (
                                    <SelectItem
                                        key={option.value}
                                        value={option.value}
                                    >
                                        {option.label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    {mode === 'search' ? (
                        <>
                            <p
                                id="media-add-source-hint"
                                className="text-[11px] text-muted-foreground"
                            >
                                {t(typeSourceHintKey[type], { source })}{' '}
                                {t('media.add.minCharsHint', {
                                    count: MIN_QUERY_LENGTH,
                                })}
                            </p>

                            <div className="space-y-1.5">
                                <Label
                                    htmlFor="media-add-query"
                                    className="text-xs text-muted-foreground"
                                >
                                    {t('media.add.searchIn', { source })}
                                </Label>
                                <div className="relative">
                                    <Search
                                        aria-hidden
                                        className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                                    />
                                    <Input
                                        id="media-add-query"
                                        type="search"
                                        value={query}
                                        onChange={(event) =>
                                            changeQuery(event.target.value)
                                        }
                                        placeholder={t(
                                            'media.add.searchPlaceholder',
                                        )}
                                        autoComplete="off"
                                        maxLength={120}
                                        aria-describedby="media-add-source-hint"
                                        className="h-9 border-border bg-card pr-9 pl-9 text-sm placeholder:text-muted-foreground/70 [&::-webkit-search-cancel-button]:hidden"
                                    />
                                    {query !== '' && (
                                        <button
                                            type="button"
                                            onClick={() => changeQuery('')}
                                            aria-label={t('media.search.clear')}
                                            className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full p-1 text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
                                        >
                                            <X
                                                aria-hidden
                                                className="h-3.5 w-3.5"
                                            />
                                        </button>
                                    )}
                                </div>
                            </div>

                            {formError !== null && (
                                <p
                                    role="alert"
                                    className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm font-bold text-destructive"
                                >
                                    {formError}
                                </p>
                            )}

                            {loading && (
                                <div
                                    role="status"
                                    className="flex items-center gap-2 text-sm text-muted-foreground"
                                >
                                    <Loader2
                                        aria-hidden
                                        className="h-4 w-4 animate-spin"
                                    />
                                    {t('media.add.searching', { source })}
                                </div>
                            )}

                            {failedSources.length > 0 && (
                                <p className="flex items-start gap-2 rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-[11px] text-muted-foreground">
                                    <AlertTriangle
                                        aria-hidden
                                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary"
                                    />
                                    <span>
                                        {failedSourcesMessage(failedSources, t)}
                                    </span>
                                </p>
                            )}

                            {searchError !== null && (
                                <div
                                    role="alert"
                                    className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm"
                                >
                                    <p className="text-muted-foreground">
                                        {searchError}
                                    </p>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() => runSearch(type, query)}
                                        className="mt-2 border-border bg-card"
                                    >
                                        {t('media.actions.retry')}
                                    </Button>
                                </div>
                            )}

                            {!loading &&
                                searchError === null &&
                                !searched &&
                                term.length < MIN_QUERY_LENGTH && (
                                    <div className="rounded-xl border border-dashed border-border bg-card/40 px-4 py-8 text-center">
                                        <Search
                                            aria-hidden
                                            className="mx-auto mb-2 h-5 w-5 text-muted-foreground"
                                        />
                                        <p className="text-xs text-muted-foreground">
                                            {t('media.add.emptyPrompt', {
                                                count: MIN_QUERY_LENGTH,
                                            })}
                                        </p>
                                    </div>
                                )}

                            {!loading &&
                                searchError === null &&
                                searched &&
                                results.length === 0 && (
                                    <div className="rounded-xl border border-dashed border-border bg-card/60 px-4 py-8 text-center">
                                        <p className="text-sm font-bold text-foreground">
                                            {t('media.add.noResultsTitle', {
                                                term,
                                            })}
                                        </p>
                                        <p className="mt-1 text-xs text-muted-foreground">
                                            {t('media.add.noResultsHint')}
                                        </p>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={() => loadManually(term)}
                                            className="mt-3 border-border bg-card"
                                        >
                                            <PenLine
                                                aria-hidden
                                                className="h-3.5 w-3.5"
                                            />
                                            {t('media.add.manualAction')}
                                        </Button>
                                    </div>
                                )}

                            {!loading &&
                                searchError === null &&
                                results.length > 0 && (
                                    <>
                                        <p
                                            role="status"
                                            className="text-[11px] text-muted-foreground"
                                        >
                                            {results.length === 1
                                                ? t('media.add.results.one')
                                                : t('media.add.results.many', {
                                                      count: results.length,
                                                  })}
                                        </p>
                                        <ul
                                            className="space-y-2"
                                            aria-label={t(
                                                'media.add.resultsLabel',
                                            )}
                                        >
                                            {results.map((candidate) => {
                                                const key =
                                                    candidateKey(candidate);
                                                const submitting =
                                                    submittingKey === key;
                                                const meta =
                                                    formatCandidateMeta(
                                                        candidate,
                                                    );

                                                return (
                                                    <li key={key}>
                                                        <div className="flex items-center gap-3 rounded-xl border border-border bg-card p-2.5">
                                                            <CandidateCover
                                                                candidate={
                                                                    candidate
                                                                }
                                                            />
                                                            <div className="min-w-0 flex-1 space-y-1">
                                                                <p className="line-clamp-2 text-sm leading-tight font-bold text-foreground">
                                                                    {
                                                                        candidate.title
                                                                    }
                                                                </p>
                                                                {meta !==
                                                                    '' && (
                                                                    <p className="truncate text-[11px] text-muted-foreground">
                                                                        {meta}
                                                                    </p>
                                                                )}
                                                                <Badge
                                                                    variant="outline"
                                                                    className="border-border bg-secondary text-[10px] font-black tracking-[0.18em] text-muted-foreground uppercase"
                                                                >
                                                                    {
                                                                        sourceLabel[
                                                                            candidate
                                                                                .source
                                                                        ]
                                                                    }
                                                                </Badge>
                                                            </div>
                                                            <Button
                                                                type="button"
                                                                size="sm"
                                                                onClick={() =>
                                                                    submitCandidate(
                                                                        candidate,
                                                                    )
                                                                }
                                                                disabled={busy}
                                                                aria-label={t(
                                                                    'media.add.addToLibrary',
                                                                    {
                                                                        title: candidate.title,
                                                                    },
                                                                )}
                                                                className="shrink-0"
                                                            >
                                                                {submitting ? (
                                                                    <Loader2
                                                                        aria-hidden
                                                                        className="h-3.5 w-3.5 animate-spin"
                                                                    />
                                                                ) : (
                                                                    <Plus
                                                                        aria-hidden
                                                                        className="h-3.5 w-3.5"
                                                                    />
                                                                )}
                                                                {t(
                                                                    'media.add.addButton',
                                                                )}
                                                            </Button>
                                                        </div>
                                                    </li>
                                                );
                                            })}
                                        </ul>
                                    </>
                                )}
                        </>
                    ) : (
                        <form
                            id="media-add-manual-form"
                            onSubmit={submitManual}
                            noValidate
                            className="space-y-3"
                        >
                            {formError !== null && (
                                <p
                                    role="alert"
                                    className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm font-bold text-destructive"
                                >
                                    {formError}
                                </p>
                            )}

                            <div className="space-y-1.5">
                                <Label
                                    htmlFor="media-add-title"
                                    className="text-xs text-muted-foreground"
                                >
                                    {t('media.fields.title')}{' '}
                                    <span aria-hidden className="text-primary">
                                        *
                                    </span>
                                </Label>
                                <Input
                                    id="media-add-title"
                                    value={manual.title}
                                    onChange={(event) =>
                                        patchManual({
                                            title: event.target.value,
                                        })
                                    }
                                    maxLength={255}
                                    autoFocus
                                    aria-required
                                    aria-invalid={
                                        errors.title !== undefined || undefined
                                    }
                                    aria-describedby={
                                        errors.title === undefined
                                            ? undefined
                                            : 'media-add-title-error'
                                    }
                                    className="border-border bg-card"
                                />
                                {errors.title !== undefined && (
                                    <p
                                        id="media-add-title-error"
                                        className="text-xs font-bold text-destructive"
                                    >
                                        {errors.title}
                                    </p>
                                )}
                            </div>

                            <div className="grid gap-3 sm:grid-cols-2">
                                <div className="space-y-1.5">
                                    <Label
                                        htmlFor="media-add-year"
                                        className="text-xs text-muted-foreground"
                                    >
                                        {t('media.fields.year')}
                                    </Label>
                                    <Input
                                        id="media-add-year"
                                        type="number"
                                        inputMode="numeric"
                                        min={1}
                                        max={2100}
                                        value={manual.year}
                                        onChange={(event) =>
                                            patchManual({
                                                year: event.target.value,
                                            })
                                        }
                                        placeholder="1999"
                                        aria-invalid={
                                            errors.year !== undefined ||
                                            undefined
                                        }
                                        aria-describedby={
                                            errors.year === undefined
                                                ? undefined
                                                : 'media-add-year-error'
                                        }
                                        className="border-border bg-card"
                                    />
                                    {errors.year !== undefined && (
                                        <p
                                            id="media-add-year-error"
                                            className="text-xs font-bold text-destructive"
                                        >
                                            {errors.year}
                                        </p>
                                    )}
                                </div>

                                <div className="space-y-1.5">
                                    <Label
                                        htmlFor="media-add-creator"
                                        className="text-xs text-muted-foreground"
                                    >
                                        {t('media.fields.creator')}
                                    </Label>
                                    <Input
                                        id="media-add-creator"
                                        value={manual.creator}
                                        onChange={(event) =>
                                            patchManual({
                                                creator: event.target.value,
                                            })
                                        }
                                        maxLength={255}
                                        placeholder={t(
                                            'media.add.creatorPlaceholder',
                                        )}
                                        aria-invalid={
                                            errors.creator !== undefined ||
                                            undefined
                                        }
                                        className="border-border bg-card"
                                    />
                                    {errors.creator !== undefined && (
                                        <p className="text-xs font-bold text-destructive">
                                            {errors.creator}
                                        </p>
                                    )}
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <Label
                                    htmlFor="media-add-synopsis"
                                    className="text-xs text-muted-foreground"
                                >
                                    {t('media.fields.synopsis')}
                                </Label>
                                <Textarea
                                    id="media-add-synopsis"
                                    value={manual.synopsis}
                                    onChange={(event) =>
                                        patchManual({
                                            synopsis: event.target.value,
                                        })
                                    }
                                    rows={3}
                                    maxLength={20000}
                                    aria-invalid={
                                        errors.synopsis !== undefined ||
                                        undefined
                                    }
                                    className="min-h-20 border-border bg-card"
                                />
                                {errors.synopsis !== undefined && (
                                    <p className="text-xs font-bold text-destructive">
                                        {errors.synopsis}
                                    </p>
                                )}
                            </div>

                            <div className="space-y-1.5">
                                <Label
                                    htmlFor="media-add-cover-url"
                                    className="text-xs text-muted-foreground"
                                >
                                    {t('media.fields.coverUrl')}
                                </Label>
                                <Input
                                    id="media-add-cover-url"
                                    type="url"
                                    inputMode="url"
                                    value={manual.coverUrl}
                                    onChange={(event) =>
                                        patchManual({
                                            coverUrl: event.target.value,
                                        })
                                    }
                                    maxLength={2048}
                                    placeholder="https://…"
                                    aria-invalid={
                                        errors.cover_url !== undefined ||
                                        undefined
                                    }
                                    aria-describedby={
                                        errors.cover_url === undefined
                                            ? undefined
                                            : 'media-add-cover-url-error'
                                    }
                                    className="border-border bg-card"
                                />
                                {errors.cover_url !== undefined && (
                                    <p
                                        id="media-add-cover-url-error"
                                        className="text-xs font-bold text-destructive"
                                    >
                                        {errors.cover_url}
                                    </p>
                                )}
                            </div>

                            <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:items-center sm:justify-between">
                                <p className="text-[11px] text-muted-foreground">
                                    {t('media.add.onlyTitleRequired')}
                                </p>
                                <Button
                                    type="submit"
                                    disabled={busy}
                                    className="sm:w-auto"
                                >
                                    {submittingManual ? (
                                        <Loader2
                                            aria-hidden
                                            className="h-4 w-4 animate-spin"
                                        />
                                    ) : (
                                        <Plus aria-hidden className="h-4 w-4" />
                                    )}
                                    {t('media.actions.add')}
                                </Button>
                            </div>
                        </form>
                    )}
                </div>

                <DialogFooter className="shrink-0 border-t border-border px-5 py-3 sm:justify-between">
                    <Button
                        type="button"
                        variant="ghost"
                        onClick={() =>
                            switchMode(mode === 'search' ? 'manual' : 'search')
                        }
                        disabled={busy}
                    >
                        {mode === 'search' ? (
                            <>
                                <PenLine aria-hidden className="h-4 w-4" />
                                {t('media.add.manualAction')}
                            </>
                        ) : (
                            <>
                                <ArrowLeft aria-hidden className="h-4 w-4" />
                                {t('media.add.backToSearch')}
                            </>
                        )}
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => onOpenChange(false)}
                        className="border-border bg-card"
                    >
                        {t('common.close')}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

interface CandidateCoverProps {
    candidate: MediaCandidate;
}

/**
 * Thumbnail of a remote hit. A source without artwork (or a broken URL) keeps
 * the type glyph so the row never collapses.
 */
function CandidateCover({ candidate }: CandidateCoverProps) {
    const [broken, setBroken] = useState(false);
    const Icon = typeIcon[candidate.type];
    const showImage =
        candidate.cover_url !== null &&
        /^https?:\/\//i.test(candidate.cover_url) &&
        !broken;

    return (
        <div
            className={cn(
                'h-16 w-11 shrink-0 overflow-hidden rounded-md border border-border',
                !showImage && 'bg-secondary',
            )}
        >
            {showImage ? (
                <img
                    src={candidate.cover_url ?? ''}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    onError={() => setBroken(true)}
                    className="h-full w-full object-cover"
                />
            ) : (
                <div
                    aria-hidden
                    className="flex h-full w-full items-center justify-center"
                >
                    <Icon
                        className="h-5 w-5 text-muted-foreground"
                        strokeWidth={1.5}
                    />
                </div>
            )}
        </div>
    );
}
