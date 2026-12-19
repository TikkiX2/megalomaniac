import { router } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { csrfHeaders } from '@/lib/csrf';
import type { TranslationKey } from '@/lib/i18n';
import { useTranslation } from '@/lib/i18n';
import type {
    MediaOption,
    PlanItem,
    PlanItemKind,
    TaskSearchResult,
} from '@/types/today';
import { ANCHOR_ORDER, anchorLabel, formatMediaProgress } from './DayItemRow';

const KIND_OPTIONS: { value: PlanItemKind; labelKey: TranslationKey }[] = [
    { value: 'obligation', labelKey: 'today.kind.obligation' },
    { value: 'task', labelKey: 'today.kind.task' },
    { value: 'media', labelKey: 'today.kind.media' },
];

const WEEKDAY_KEYS: TranslationKey[] = [
    'today.weekday.sunday',
    'today.weekday.monday',
    'today.weekday.tuesday',
    'today.weekday.wednesday',
    'today.weekday.thursday',
    'today.weekday.friday',
    'today.weekday.saturday',
];

const FIELD_LABEL_CLASS =
    'text-[10px] font-black uppercase tracking-widest text-muted-foreground';

/** Se evalúa en cada request: la cookie XSRF rota en cada respuesta. */
const jsonHeaders = () => ({
    'Content-Type': 'application/json',
    Accept: 'application/json',
    ...csrfHeaders(),
});

interface Props {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    date: string;
    items: PlanItem[];
    item: PlanItem | null;
    initialKind: PlanItemKind;
    /** Momento del día con el que abre un alta (por ejemplo, desde un tramo vacío). */
    initialAnchor?: string;
    /** Tarea ya elegida al abrir el alta (por ejemplo, desde la bandeja). */
    initialTask?: TaskSearchResult | null;
    /** Props de Inertia a refrescar tras guardar; `null` no refresca nada. */
    reloadOnly?: string[] | null;
}

/**
 * Alta y edición de un ítem del día. Tarea y media se buscan contra el día y
 * la biblioteca; obligación es título libre. La cadena se elige en un solo
 * selector: momento del día o "después de…" otro ítem.
 */
export default function DayItemDialog({
    open,
    onOpenChange,
    date,
    items,
    item,
    initialKind,
    initialAnchor = 'no_anchor',
    initialTask = null,
    reloadOnly = ['day'],
}: Props) {
    const { t, locale } = useTranslation();
    const isEdit = item !== null;
    const [kind, setKind] = useState<PlanItemKind>(item?.kind ?? initialKind);
    const [title, setTitle] = useState(item?.title ?? '');
    const [task, setTask] = useState<TaskSearchResult | null>(
        item?.task
            ? {
                  id: item.task.id,
                  title: item.task.title,
                  project: item.project,
              }
            : initialTask,
    );
    const [media, setMedia] = useState<MediaOption | null>(item?.media ?? null);
    const [trigger, setTrigger] = useState(
        item?.after_item_id
            ? `after:${item.after_item_id}`
            : `anchor:${item?.anchor ?? initialAnchor}`,
    );
    const [startTime, setStartTime] = useState(
        item?.start_time?.slice(0, 5) ?? '',
    );
    const [duration, setDuration] = useState(
        item?.duration_min !== null && item?.duration_min !== undefined
            ? String(item.duration_min)
            : '',
    );
    const [applyToRule, setApplyToRule] = useState(false);
    const [query, setQuery] = useState('');
    const [taskResults, setTaskResults] = useState<TaskSearchResult[]>([]);
    const [mediaResults, setMediaResults] = useState<MediaOption[]>([]);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const searching = !isEdit && (kind === 'task' || kind === 'media');

    useEffect(() => {
        if (!open || !searching) {
            return;
        }

        let ignore = false;
        const timer = setTimeout(async () => {
            const path = kind === 'task' ? '/today/tasks' : '/today/media';
            const res = await fetch(
                `${path}?q=${encodeURIComponent(query.trim())}`,
                {
                    headers: { Accept: 'application/json', ...csrfHeaders() },
                },
            );

            if (!res.ok || ignore) {
                return;
            }

            const payload: unknown = await res.json();

            if (ignore) {
                return;
            }

            if (kind === 'task') {
                setTaskResults(payload as TaskSearchResult[]);
            } else {
                setMediaResults(
                    (payload as { data: MediaOption[] }).data ?? [],
                );
            }
        }, 250);

        return () => {
            ignore = true;
            clearTimeout(timer);
        };
    }, [open, searching, kind, query]);

    const descendants = new Set<number>();
    if (item !== null) {
        const queue = [item.id];
        while (queue.length > 0) {
            const parentId = queue.shift() as number;
            items.forEach((candidate) => {
                if (
                    candidate.after_item_id === parentId &&
                    !descendants.has(candidate.id)
                ) {
                    descendants.add(candidate.id);
                    queue.push(candidate.id);
                }
            });
        }
    }

    const chainOptions = items.filter(
        (candidate) =>
            candidate.id !== item?.id && !descendants.has(candidate.id),
    );
    const chainTarget = trigger.startsWith('after:')
        ? (items.find(
              (candidate) =>
                  candidate.id === Number(trigger.slice('after:'.length)),
          ) ?? null)
        : null;
    const canApplyToRule =
        item !== null &&
        item.rule_id !== null &&
        (chainTarget === null || chainTarget.rule_id !== null);
    const weekdayLabel = t(
        WEEKDAY_KEYS[new Date(`${date}T00:00:00`).getDay()] ??
            'today.weekday.sunday',
    );

    const durationNumber = duration === '' ? null : Number(duration);
    const validDuration =
        durationNumber === null ||
        (Number.isInteger(durationNumber) &&
            durationNumber >= 1 &&
            durationNumber <= 1440);
    const hasTarget = isEdit
        ? title.trim() !== ''
        : kind === 'obligation'
          ? title.trim() !== ''
          : kind === 'task'
            ? task !== null
            : media !== null;
    const canSubmit = !saving && validDuration && hasTarget;

    const submit = async () => {
        if (!canSubmit) {
            return;
        }

        setSaving(true);
        setError(null);

        const body: Record<string, unknown> = {};

        if (item !== null) {
            body.title = title.trim();
            body.start_time = startTime === '' ? null : startTime;
            body.duration_min = durationNumber;
        } else {
            body.date = date;
            body.kind = kind;

            if (kind === 'obligation') {
                body.title = title.trim();
            } else if (kind === 'task') {
                body.task_id = task?.id;
            } else {
                body.media_entry_id = media?.id;
            }

            if (startTime !== '') {
                body.start_time = startTime;
            }

            if (durationNumber !== null) {
                body.duration_min = durationNumber;
            }
        }

        if (trigger.startsWith('after:')) {
            body.after_item_id = Number(trigger.slice('after:'.length));
            body.anchor = 'no_anchor';
        } else {
            body.anchor = trigger.slice('anchor:'.length);

            if (item !== null) {
                body.after_item_id = null;
            }
        }

        if (canApplyToRule && applyToRule) {
            body.apply_to_rule = true;
        }

        const res = await fetch(
            item !== null ? `/today/items/${item.id}` : '/today/items',
            {
                method: item !== null ? 'PATCH' : 'POST',
                headers: jsonHeaders(),
                body: JSON.stringify(body),
                redirect: 'manual',
            },
        );

        if (res.status >= 400) {
            const payload = (await res.json().catch(() => null)) as {
                message?: string;
                errors?: Record<string, string[]>;
            } | null;
            const firstError = payload?.errors
                ? Object.values(payload.errors)[0]?.[0]
                : undefined;
            setError(
                firstError ??
                    payload?.message ??
                    t('today.itemDialog.saveError'),
            );
            setSaving(false);
            return;
        }

        onOpenChange(false);

        if (reloadOnly !== null) {
            await router.reload({ only: reloadOnly });
        }
    };

    const selectedTask = task && (
        <div className="flex items-center gap-2 rounded-lg border border-primary/40 bg-primary/5 px-3 py-2">
            <span className="min-w-0 flex-1 truncate text-sm font-bold text-foreground">
                {task.title}
            </span>
            {task.project && (
                <span className="shrink-0 text-[10px] font-black tracking-wider text-muted-foreground uppercase">
                    {task.project.name}
                </span>
            )}
            <button
                type="button"
                onClick={() => setTask(null)}
                className="-my-2 flex h-11 shrink-0 items-center px-2 text-xs font-bold text-muted-foreground hover:text-foreground"
            >
                {t('today.common.remove')}
            </button>
        </div>
    );

    const selectedMedia = media && (
        <div className="flex items-center gap-2 rounded-lg border border-primary/40 bg-primary/5 px-3 py-2">
            {media.cover_url && (
                <img
                    src={media.cover_url}
                    alt=""
                    className="h-10 w-8 shrink-0 rounded object-cover"
                />
            )}
            <span className="min-w-0 flex-1 truncate text-sm font-bold text-foreground">
                {media.title}
            </span>
            <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                {formatMediaProgress(media, t)}
            </span>
            <button
                type="button"
                onClick={() => setMedia(null)}
                className="-my-2 flex h-11 shrink-0 items-center px-2 text-xs font-bold text-muted-foreground hover:text-foreground"
            >
                {t('today.common.remove')}
            </button>
        </div>
    );

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="border-border bg-card">
                <DialogHeader>
                    <DialogTitle className="text-base font-black text-foreground">
                        {isEdit
                            ? t('today.itemDialog.editTitle')
                            : t('today.itemDialog.addTitle')}
                    </DialogTitle>
                    <DialogDescription className="sr-only">
                        {isEdit
                            ? t('today.itemDialog.editDescription')
                            : t('today.itemDialog.addDescription')}
                    </DialogDescription>
                </DialogHeader>

                <div className="flex flex-col gap-4">
                    <div className="flex flex-col gap-1.5">
                        <span className={FIELD_LABEL_CLASS}>
                            {t('today.common.kind')}
                        </span>
                        <div
                            className="flex gap-2"
                            role="group"
                            aria-label={t('today.itemDialog.kindAria')}
                        >
                            {KIND_OPTIONS.map((option) => (
                                <button
                                    key={option.value}
                                    type="button"
                                    onClick={() => {
                                        setKind(option.value);
                                        setQuery('');
                                    }}
                                    disabled={isEdit && kind !== option.value}
                                    aria-pressed={kind === option.value}
                                    className={`h-11 flex-1 rounded-lg border px-3 text-xs font-black transition disabled:cursor-not-allowed disabled:opacity-40 ${
                                        kind === option.value
                                            ? 'border-primary bg-primary text-primary-foreground'
                                            : 'border-border bg-background text-muted-foreground hover:border-primary/60 hover:text-foreground'
                                    }`}
                                >
                                    {t(option.labelKey)}
                                </button>
                            ))}
                        </div>
                    </div>

                    {kind === 'obligation' && (
                        <label className="flex flex-col gap-1.5">
                            <span className={FIELD_LABEL_CLASS}>
                                {t('today.common.title')}
                            </span>
                            <Input
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                placeholder={t(
                                    'today.itemDialog.titlePlaceholder',
                                )}
                                autoFocus
                                className="h-11 border-border bg-background"
                            />
                        </label>
                    )}

                    {isEdit && kind !== 'obligation' && (
                        <label className="flex flex-col gap-1.5">
                            <span className={FIELD_LABEL_CLASS}>
                                {t('today.common.title')}
                            </span>
                            <Input
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                className="h-11 border-border bg-background"
                            />
                        </label>
                    )}

                    {searching && kind === 'task' && (
                        <div className="flex flex-col gap-2">
                            <label
                                htmlFor="day-item-task-search"
                                className={FIELD_LABEL_CLASS}
                            >
                                {t('today.kind.task')}
                            </label>
                            {selectedTask}
                            <Input
                                id="day-item-task-search"
                                value={query}
                                onChange={(e) => setQuery(e.target.value)}
                                placeholder={t(
                                    'today.itemDialog.searchTasksPlaceholder',
                                )}
                                className="h-11 border-border bg-background"
                            />
                            <div className="max-h-48 overflow-y-auto rounded-lg border border-border">
                                {taskResults.length === 0 ? (
                                    <p className="px-3 py-2 text-xs text-muted-foreground">
                                        {query.trim() === ''
                                            ? t(
                                                  'today.itemDialog.noTasksToLink',
                                              )
                                            : t(
                                                  'today.itemDialog.noMatchingTasks',
                                              )}
                                    </p>
                                ) : (
                                    taskResults.map((result) => (
                                        <button
                                            key={result.id}
                                            type="button"
                                            onClick={() => {
                                                setTask(result);
                                                setQuery('');
                                            }}
                                            className={`flex h-11 w-full items-center gap-2 px-3 text-left transition hover:bg-background ${
                                                task?.id === result.id
                                                    ? 'bg-primary/10'
                                                    : ''
                                            }`}
                                        >
                                            <span className="min-w-0 flex-1 truncate text-sm text-foreground">
                                                {result.title}
                                            </span>
                                            {result.project && (
                                                <span className="shrink-0 text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
                                                    {result.project.name}
                                                </span>
                                            )}
                                        </button>
                                    ))
                                )}
                            </div>
                        </div>
                    )}

                    {searching && kind === 'media' && (
                        <div className="flex flex-col gap-2">
                            <label
                                htmlFor="day-item-media-search"
                                className={FIELD_LABEL_CLASS}
                            >
                                {t('today.itemDialog.work')}
                            </label>
                            {selectedMedia}
                            <Input
                                id="day-item-media-search"
                                value={query}
                                onChange={(e) => setQuery(e.target.value)}
                                placeholder={t(
                                    'today.itemDialog.searchLibraryPlaceholder',
                                )}
                                className="h-11 border-border bg-background"
                            />
                            <div className="max-h-48 overflow-y-auto rounded-lg border border-border">
                                {mediaResults.length === 0 ? (
                                    <p className="px-3 py-2 text-xs text-muted-foreground">
                                        {query.trim() === ''
                                            ? t(
                                                  'today.itemDialog.noMediaInLibrary',
                                              )
                                            : t(
                                                  'today.itemDialog.noMatchingMedia',
                                              )}
                                    </p>
                                ) : (
                                    mediaResults.map((result) => (
                                        <button
                                            key={result.id}
                                            type="button"
                                            onClick={() => {
                                                setMedia(result);
                                                setQuery('');
                                            }}
                                            className={`flex h-11 w-full items-center gap-2 px-3 text-left transition hover:bg-background ${
                                                media?.id === result.id
                                                    ? 'bg-primary/10'
                                                    : ''
                                            }`}
                                        >
                                            {result.cover_url ? (
                                                <img
                                                    src={result.cover_url}
                                                    alt=""
                                                    loading="lazy"
                                                    className="h-8 w-6 shrink-0 rounded object-cover"
                                                />
                                            ) : (
                                                <span className="h-8 w-6 shrink-0 rounded bg-border" />
                                            )}
                                            <span className="min-w-0 flex-1 truncate text-sm text-foreground">
                                                {result.title}
                                            </span>
                                            <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                                                {formatMediaProgress(result, t)}
                                            </span>
                                        </button>
                                    ))
                                )}
                            </div>
                        </div>
                    )}

                    <div className="flex flex-col gap-1.5">
                        <label
                            htmlFor="day-item-trigger"
                            className={FIELD_LABEL_CLASS}
                        >
                            {t('today.itemDialog.moment')}
                        </label>
                        <Select value={trigger} onValueChange={setTrigger}>
                            <SelectTrigger
                                id="day-item-trigger"
                                className="h-11 w-full border-border bg-background"
                            >
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {ANCHOR_ORDER.map((anchor) => (
                                    <SelectItem
                                        key={anchor}
                                        value={`anchor:${anchor}`}
                                    >
                                        {anchorLabel(anchor, t)}
                                    </SelectItem>
                                ))}
                                {chainOptions.length > 0 && (
                                    <SelectGroup>
                                        <SelectLabel>
                                            {t('today.trigger.after')}
                                        </SelectLabel>
                                        {chainOptions.map((option) => (
                                            <SelectItem
                                                key={option.id}
                                                value={`after:${option.id}`}
                                            >
                                                {option.title}
                                            </SelectItem>
                                        ))}
                                    </SelectGroup>
                                )}
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="flex flex-wrap items-end gap-3">
                        <label className="flex flex-col gap-1.5">
                            <span className={FIELD_LABEL_CLASS}>
                                {t('today.common.time')}
                            </span>
                            <Input
                                type="time"
                                value={startTime}
                                onChange={(e) => setStartTime(e.target.value)}
                                className="h-11 w-28 border-border bg-background"
                            />
                        </label>
                        <label className="flex flex-col gap-1.5">
                            <span className={FIELD_LABEL_CLASS}>
                                {t('today.common.durationMinLabel')}
                            </span>
                            <Input
                                type="number"
                                min={1}
                                max={1440}
                                value={duration}
                                onChange={(e) => setDuration(e.target.value)}
                                placeholder="—"
                                className="h-11 w-24 border-border bg-background"
                            />
                        </label>
                    </div>

                    {canApplyToRule && (
                        <label className="flex h-11 items-center gap-2 text-sm text-foreground">
                            <input
                                type="checkbox"
                                checked={applyToRule}
                                onChange={(e) =>
                                    setApplyToRule(e.target.checked)
                                }
                            />
                            {t('today.itemDialog.applyToEvery', {
                                weekday:
                                    locale === 'es'
                                        ? weekdayLabel.toLowerCase()
                                        : weekdayLabel,
                            })}
                        </label>
                    )}

                    {error && (
                        <p
                            role="alert"
                            className="text-xs font-bold text-primary"
                        >
                            {error}
                        </p>
                    )}
                </div>

                <DialogFooter>
                    <button
                        type="button"
                        onClick={() => onOpenChange(false)}
                        className="h-11 rounded-lg border border-border bg-background px-4 text-xs font-black text-muted-foreground transition hover:text-foreground"
                    >
                        {t('common.cancel')}
                    </button>
                    <button
                        type="button"
                        onClick={submit}
                        disabled={!canSubmit}
                        className="h-11 rounded-lg bg-primary px-5 text-xs font-black text-primary-foreground transition hover:bg-primary/90 disabled:opacity-40"
                    >
                        {saving ? t('today.common.saving') : t('common.save')}
                    </button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
