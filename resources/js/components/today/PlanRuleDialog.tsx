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
    PlanItemKind,
    PlanRule,
    TaskSearchResult,
} from '@/types/today';
import { ANCHOR_ORDER, anchorLabel, formatMediaProgress } from './DayItemRow';

const KIND_OPTIONS: { value: PlanItemKind; labelKey: TranslationKey }[] = [
    { value: 'obligation', labelKey: 'today.kind.obligation' },
    { value: 'task', labelKey: 'today.kind.task' },
    { value: 'media', labelKey: 'today.kind.media' },
];

/** Lunes a domingo: el orden en que se lee el patrón. */
const WEEKDAY_CHIPS: {
    value: number;
    labelKey: TranslationKey;
    fullKey: TranslationKey;
}[] = [
    {
        value: 1,
        labelKey: 'today.weekdayShort.mon',
        fullKey: 'today.weekday.monday',
    },
    {
        value: 2,
        labelKey: 'today.weekdayShort.tue',
        fullKey: 'today.weekday.tuesday',
    },
    {
        value: 3,
        labelKey: 'today.weekdayShort.wed',
        fullKey: 'today.weekday.wednesday',
    },
    {
        value: 4,
        labelKey: 'today.weekdayShort.thu',
        fullKey: 'today.weekday.thursday',
    },
    {
        value: 5,
        labelKey: 'today.weekdayShort.fri',
        fullKey: 'today.weekday.friday',
    },
    {
        value: 6,
        labelKey: 'today.weekdayShort.sat',
        fullKey: 'today.weekday.saturday',
    },
    {
        value: 0,
        labelKey: 'today.weekdayShort.sun',
        fullKey: 'today.weekday.sunday',
    },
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
    rule: PlanRule | null;
    /** Día desde el que se abre el alta; en edición manda `rule.weekdays`. */
    weekdays: number[];
    rules: PlanRule[];
}

/**
 * Alta y edición de una regla del patrón semanal. Los chips de días son a la
 * vez los días de la regla y el "repetir también en…": suman días a la misma
 * regla, nunca clonan.
 *
 * En `PATCH` los campos de vínculo (`kind`, `task_id`, `media_entry_id`) viajan
 * solo cuando cambian de verdad: el backend rechaza un `kind` que no aporta el
 * enlace correcto. Al cambiar de tipo se manda el tipo nuevo, el FK nuevo y
 * `null` para el FK viejo.
 */
export default function PlanRuleDialog({
    open,
    onOpenChange,
    rule,
    weekdays,
    rules,
}: Props) {
    const { t } = useTranslation();
    const isEdit = rule !== null;
    const [kind, setKind] = useState<PlanItemKind>(rule?.kind ?? 'obligation');
    const [title, setTitle] = useState(rule?.title ?? '');
    const [task, setTask] = useState<TaskSearchResult | null>(
        rule?.task
            ? { id: rule.task.id, title: rule.task.title, project: null }
            : null,
    );
    const [media, setMedia] = useState<MediaOption | null>(rule?.media ?? null);
    const [days, setDays] = useState<number[]>(() =>
        [...(rule?.weekdays ?? weekdays)].sort((a, b) => a - b),
    );
    const [trigger, setTrigger] = useState(() => {
        if (rule?.after_rule_id !== null && rule?.after_rule_id !== undefined) {
            return `after:${rule.after_rule_id}`;
        }

        return `anchor:${rule?.anchor ?? 'no_anchor'}`;
    });
    const [startTime, setStartTime] = useState(
        rule?.start_time?.slice(0, 5) ?? '',
    );
    const [duration, setDuration] = useState(
        rule?.duration_min !== null && rule?.duration_min !== undefined
            ? String(rule.duration_min)
            : '',
    );
    const [active, setActive] = useState(rule?.active ?? true);
    const [query, setQuery] = useState('');
    const [taskResults, setTaskResults] = useState<TaskSearchResult[]>([]);
    const [mediaResults, setMediaResults] = useState<MediaOption[]>([]);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const searching = kind === 'task' || kind === 'media';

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

    // Una regla no puede encadenarse a sí misma ni a su propia cadena.
    const descendants = new Set<number>();

    if (rule !== null) {
        const queue = [rule.id];

        while (queue.length > 0) {
            const parentId = queue.shift() as number;

            rules.forEach((candidate) => {
                if (
                    candidate.after_rule_id === parentId &&
                    !descendants.has(candidate.id)
                ) {
                    descendants.add(candidate.id);
                    queue.push(candidate.id);
                }
            });
        }
    }

    const currentAfterId = trigger.startsWith('after:')
        ? Number(trigger.slice('after:'.length))
        : null;
    // Otra regla del mismo día (o el destino ya elegido, para que el selector
    // nunca quede en blanco al cambiar los días).
    const afterOptions = rules.filter(
        (candidate) =>
            candidate.id !== rule?.id &&
            !descendants.has(candidate.id) &&
            (candidate.weekdays.some((day) => days.includes(day)) ||
                candidate.id === rule?.after_rule_id ||
                candidate.id === currentAfterId),
    );

    const toggleDay = (value: number) => {
        setDays((previous) =>
            previous.includes(value)
                ? previous.filter((day) => day !== value)
                : [...previous, value].sort((a, b) => a - b),
        );
    };

    const durationNumber = duration === '' ? null : Number(duration);
    const validDuration =
        durationNumber === null ||
        (Number.isInteger(durationNumber) &&
            durationNumber >= 1 &&
            durationNumber <= 1440);
    // Un vínculo nullado por borrado de la tarea/obra se puede editar sin tocarlo
    // (el PATCH omite kind/FKs); cualquier otro caso exige elegir el vínculo.
    const linkValid =
        kind === 'obligation' ||
        (kind === 'task' &&
            (task !== null ||
                (rule !== null &&
                    rule.kind === 'task' &&
                    rule.task === null))) ||
        (kind === 'media' &&
            (media !== null ||
                (rule !== null &&
                    rule.kind === 'media' &&
                    rule.media === null)));
    const hasTarget = title.trim() !== '' && linkValid;
    const canSubmit = !saving && validDuration && days.length > 0 && hasTarget;

    const submit = async () => {
        if (!canSubmit) {
            return;
        }

        setSaving(true);
        setError(null);

        const body: Record<string, unknown> = {
            title: title.trim(),
            weekdays: [...days].sort((a, b) => a - b),
            start_time: startTime === '' ? null : startTime,
            duration_min: durationNumber,
            active,
        };

        if (trigger.startsWith('after:')) {
            body.after_rule_id = Number(trigger.slice('after:'.length));
            body.anchor = 'no_anchor';
        } else {
            body.after_rule_id = null;
            body.anchor = trigger.slice('anchor:'.length);
        }

        if (rule === null) {
            body.kind = kind;

            if (kind === 'task') {
                body.task_id = task?.id;
            } else if (kind === 'media') {
                body.media_entry_id = media?.id;
            }
        } else {
            const linkChanged =
                kind !== rule.kind ||
                (kind === 'task' && task?.id !== rule.task?.id) ||
                (kind === 'media' && media?.id !== rule.media?.id);

            if (linkChanged) {
                body.kind = kind;

                if (kind === 'task') {
                    body.task_id = task?.id;
                    body.media_entry_id = null;
                } else if (kind === 'media') {
                    body.media_entry_id = media?.id;
                    body.task_id = null;
                } else {
                    body.task_id = null;
                    body.media_entry_id = null;
                }
            }
        }

        const res = await fetch(
            rule !== null
                ? `/today/week/rules/${rule.id}`
                : '/today/week/rules',
            {
                method: rule !== null ? 'PATCH' : 'POST',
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
                    t('today.ruleDialog.saveError'),
            );
            setSaving(false);
            return;
        }

        onOpenChange(false);
        await router.reload({ only: ['weekdays', 'rules', 'days', 'pool'] });
    };

    const selectedTask = task && (
        <div className="flex items-center gap-2 rounded-lg border border-primary/40 bg-primary/5 px-3 py-2">
            <span className="min-w-0 flex-1 truncate text-sm font-bold text-foreground">
                {task.title}
            </span>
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
                            ? t('today.ruleDialog.editTitle')
                            : t('today.ruleDialog.newTitle')}
                    </DialogTitle>
                    <DialogDescription className="sr-only">
                        {isEdit
                            ? t('today.ruleDialog.editDescription')
                            : t('today.ruleDialog.newDescription')}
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
                            aria-label={t('today.ruleDialog.kindAria')}
                        >
                            {KIND_OPTIONS.map((option) => (
                                <button
                                    key={option.value}
                                    type="button"
                                    onClick={() => {
                                        setKind(option.value);
                                        setQuery('');
                                    }}
                                    aria-pressed={kind === option.value}
                                    className={`h-11 flex-1 rounded-lg border px-3 text-xs font-black transition ${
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

                    <label
                        htmlFor="plan-rule-title"
                        className="flex flex-col gap-1.5"
                    >
                        <span className={FIELD_LABEL_CLASS}>
                            {t('today.common.title')}
                        </span>
                        <Input
                            id="plan-rule-title"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            placeholder={t('today.ruleDialog.titlePlaceholder')}
                            autoFocus
                            className="h-11 border-border bg-background"
                        />
                    </label>

                    {searching && kind === 'task' && (
                        <div className="flex flex-col gap-2">
                            <label
                                htmlFor="plan-rule-task-search"
                                className={FIELD_LABEL_CLASS}
                            >
                                {t('today.kind.task')}
                            </label>
                            {selectedTask}
                            <Input
                                id="plan-rule-task-search"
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

                                                if (title.trim() === '') {
                                                    setTitle(result.title);
                                                }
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
                                htmlFor="plan-rule-media-search"
                                className={FIELD_LABEL_CLASS}
                            >
                                {t('today.itemDialog.work')}
                            </label>
                            {selectedMedia}
                            <Input
                                id="plan-rule-media-search"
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

                                                if (title.trim() === '') {
                                                    setTitle(result.title);
                                                }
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
                        <span className={FIELD_LABEL_CLASS}>
                            {t('today.ruleDialog.days')}
                        </span>
                        <div
                            className="flex flex-wrap gap-1.5"
                            role="group"
                            aria-label={t('today.ruleDialog.daysAria')}
                        >
                            {WEEKDAY_CHIPS.map((chip) => (
                                <button
                                    key={chip.value}
                                    type="button"
                                    onClick={() => toggleDay(chip.value)}
                                    aria-pressed={days.includes(chip.value)}
                                    aria-label={t(chip.fullKey)}
                                    className={`h-11 min-w-11 rounded-lg border px-2 text-xs font-black transition ${
                                        days.includes(chip.value)
                                            ? 'border-primary bg-primary text-primary-foreground'
                                            : 'border-border bg-background text-muted-foreground hover:border-primary/60 hover:text-foreground'
                                    }`}
                                >
                                    {t(chip.labelKey)}
                                </button>
                            ))}
                        </div>
                        <p className="text-xs text-muted-foreground">
                            {t('today.ruleDialog.repeatAlso')}
                        </p>
                    </div>

                    <div className="flex flex-col gap-1.5">
                        <label
                            htmlFor="plan-rule-trigger"
                            className={FIELD_LABEL_CLASS}
                        >
                            {t('today.ruleDialog.trigger')}
                        </label>
                        <Select value={trigger} onValueChange={setTrigger}>
                            <SelectTrigger
                                id="plan-rule-trigger"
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
                                {afterOptions.length > 0 && (
                                    <SelectGroup>
                                        <SelectLabel>
                                            {t('today.trigger.after')}
                                        </SelectLabel>
                                        {afterOptions.map((option) => (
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
                        <label
                            htmlFor="plan-rule-time"
                            className="flex flex-col gap-1.5"
                        >
                            <span className={FIELD_LABEL_CLASS}>
                                {t('today.common.time')}
                            </span>
                            <Input
                                id="plan-rule-time"
                                type="time"
                                value={startTime}
                                onChange={(e) => setStartTime(e.target.value)}
                                className="h-11 w-28 border-border bg-background"
                            />
                        </label>
                        <label
                            htmlFor="plan-rule-duration"
                            className="flex flex-col gap-1.5"
                        >
                            <span className={FIELD_LABEL_CLASS}>
                                {t('today.common.durationMinLabel')}
                            </span>
                            <Input
                                id="plan-rule-duration"
                                type="number"
                                min={1}
                                max={1440}
                                value={duration}
                                onChange={(e) => setDuration(e.target.value)}
                                placeholder="—"
                                className="h-11 w-24 border-border bg-background"
                            />
                        </label>
                        <label className="flex h-11 items-center gap-2 text-sm text-foreground">
                            <input
                                type="checkbox"
                                checked={active}
                                onChange={(e) => setActive(e.target.checked)}
                            />
                            {t('today.ruleDialog.active')}
                        </label>
                    </div>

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
