import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { Fragment, useState } from 'react';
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
import type { TranslationKey } from '@/lib/i18n';
import { useTranslation } from '@/lib/i18n';
import type { SharedData } from '@/types';

interface AiEnabled {
    ai_enabled?: boolean;
}

interface WorkoutSet {
    id: number;
    set_number?: number;
    weight: string | number | null;
    reps: string | number | null;
    rpe?: string | number | null;
    completed?: boolean;
}

interface WorkoutExercise {
    id: number;
    exercise_id: number;
    exercise?: { name: string } | null;
    sets: WorkoutSet[];
}

interface Workout {
    id: number;
    started_at: string;
    ended_at: string;
    routine?: { name: string; focus?: string } | null;
    exercises: WorkoutExercise[];
}

interface PersonalRecordItem {
    id: number;
    type: string;
    value: string | number;
    reps: number | null;
    weight: string | number | null;
    achieved_at: string;
    exercise?: { name: string } | null;
}

interface PaginatedWorkouts {
    data: Workout[];
    links: { url: string | null; label: string; active: boolean }[];
    current_page: number;
    last_page: number;
    total: number;
}

interface RoutineOption {
    id: number;
    name: string;
    focus?: string | null;
    scheduled_date?: string | null;
    exercises_count?: number;
}

interface Props {
    workouts: PaginatedWorkouts;
    personalRecords?: PersonalRecordItem[];
    routines?: RoutineOption[];
}

/** Radix forbids `value=""` on a SelectItem; sentinel for «Sesión rápida». */
const QUICK_SESSION = '__quick__';

function calcVolume(w: Workout): number {
    let vol = 0;
    for (const ex of w.exercises ?? []) {
        for (const s of ex.sets ?? []) {
            const weight = parseFloat(String(s.weight ?? '0'));
            const reps = parseInt(String(s.reps ?? '0'), 10);
            if (!isNaN(weight) && !isNaN(reps) && weight > 0 && reps > 0) {
                vol += weight * reps;
            }
        }
    }
    return vol;
}

function calcSets(w: Workout): number {
    return (w.exercises ?? []).reduce(
        (acc, ex) => acc + (ex.sets?.length ?? 0),
        0,
    );
}

const PR_TYPE_KEYS: Record<string, TranslationKey> = {
    one_rm: 'fitness.history.prType.oneRm',
    reps: 'fitness.history.prType.reps',
    weight: 'fitness.history.prType.weight',
};

type Translate = (
    key: TranslationKey,
    replacements?: Record<string, string | number>,
) => string;

function formatDate(dt: string, dateLocale: string): string {
    if (!dt) return '—';
    try {
        return new Date(dt).toLocaleDateString(dateLocale, {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
    } catch {
        return dt.slice(0, 10);
    }
}

function prLabel(type: string, t: Translate): string {
    return t(PR_TYPE_KEYS[type] ?? PR_TYPE_KEYS.weight);
}

/** Valor local `YYYY-MM-DDTHH:mm` para un `<input type="datetime-local">`. */
function toLocalInputValue(d: Date): string {
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Peso/reps/RPE legible (los decimales de Eloquent llegan como string). */
function fmtNumber(v: string | number | null | undefined): string {
    if (v === null || v === undefined || v === '') return '—';
    const n = typeof v === 'number' ? v : parseFloat(String(v));
    if (isNaN(n)) return '—';
    return Number.isInteger(n) ? String(n) : String(parseFloat(n.toFixed(2)));
}

/** Etiqueta de una fila de set expandida: `N · weight kg × reps · rpe`. */
function setLabel(s: WorkoutSet, idx: number): string {
    const weight = fmtNumber(s.weight);
    const parts = [
        `${s.set_number ?? idx + 1} · ${weight === '—' ? '—' : `${weight} kg`} × ${fmtNumber(s.reps)}`,
    ];
    const rpe = fmtNumber(s.rpe);
    if (rpe !== '—') {
        parts.push(`· ${rpe}`);
    }
    return parts.join(' ');
}

export default function History({
    workouts,
    personalRecords,
    routines = [],
}: Props) {
    const { t, locale } = useTranslation();
    const dateLocale = locale === 'en' ? 'en-US' : 'es-ES';
    const { auth } = usePage<SharedData>().props;
    const user = auth.user as unknown as AiEnabled;
    const aiEnabled = user?.ai_enabled ?? false;

    const data = workouts?.data ?? [];

    // Expandable rows: chevron estado local por id
    const [expandedIds, setExpandedIds] = useState<Set<number>>(new Set());
    const toggleExpand = (id: number) => {
        setExpandedIds((prev) => {
            const next = new Set(prev);
            if (next.has(id)) {
                next.delete(id);
            } else {
                next.add(id);
            }
            return next;
        });
    };

    // Error de «Repetir»: conflict con workout activo, fuente activa, etc.
    const [repeatError, setRepeatError] = useState('');

    const clearRepeatError = () => setRepeatError('');

    // Modal «Agregar entrenamiento anterior»
    const [logPastOpen, setLogPastOpen] = useState(false);
    const {
        data: logForm,
        setData: setLogForm,
        post,
        transform,
        processing,
        errors,
        clearErrors,
    } = useForm({
        routine_id: QUICK_SESSION,
        started_at: toLocalInputValue(new Date()),
        notes: '',
    });

    const openLogPast = () => {
        clearErrors();
        setLogForm('routine_id', QUICK_SESSION);
        setLogForm('started_at', toLocalInputValue(new Date()));
        setLogForm('notes', '');
        setLogPastOpen(true);
    };

    const submitLogPast = (e: React.FormEvent) => {
        e.preventDefault();
        transform((data) => ({
            routine_id:
                data.routine_id === QUICK_SESSION
                    ? null
                    : Number(data.routine_id),
            started_at: data.started_at,
            notes: data.notes,
        }));
        post('/gym/workouts/log-past', {
            onSuccess: () => {
                setLogPastOpen(false);
                router.reload({ only: ['workouts'] });
            },
        });
    };

    const handleRepeat = (w: Workout) => {
        if (confirm(t('fitness.history.repeatConfirm'))) {
            setRepeatError('');
            router.post(
                `/gym/workouts/${w.id}/repeat`,
                {},
                {
                    onSuccess: () => router.visit('/fitness/gym'),
                    onError: (errors) => {
                        const workoutErr = errors?.workout;
                        const message =
                            typeof workoutErr === 'string' && workoutErr
                                ? workoutErr
                                : t('fitness.history.repeatError');
                        setRepeatError(message);
                    },
                },
            );
        }
    };

    // AI Analysis state
    const [aiInsight, setAiInsight] = useState<string | null>(null);
    const [loadingAiInsight, setLoadingAiInsight] = useState(false);
    const [aiInsightError, setAiInsightError] = useState('');

    const fetchAiInsight = async () => {
        setLoadingAiInsight(true);
        setAiInsightError('');
        try {
            const res = await fetch('/ai/insights/workout', {
                headers: { Accept: 'application/json' },
            });
            if (res.ok) {
                const result = await res.json();
                if (result.insight) {
                    setAiInsight(result.insight);
                } else {
                    setAiInsightError(
                        result.message || t('fitness.history.noInsights'),
                    );
                }
            } else {
                setAiInsightError(t('fitness.history.failedFetch'));
            }
        } catch {
            setAiInsightError(t('fitness.history.networkError'));
        } finally {
            setLoadingAiInsight(false);
        }
    };

    return (
        <>
            <Head title={t('fitness.history.metaTitle')} />
            <div className="mx-auto flex w-full max-w-6xl animate-in flex-col gap-6 p-6 duration-500 fade-in lg:p-8">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                        <h1 className="flex items-center gap-3 text-3xl font-black tracking-tight text-foreground">
                            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-primary/30 bg-primary/15 text-primary">
                                <span className="material-symbols-outlined">
                                    history
                                </span>
                            </span>
                            {t('fitness.history.title')}
                        </h1>
                        <p className="mt-2 text-sm font-medium text-muted-foreground">
                            {t('fitness.history.subtitle', {
                                count: workouts.total,
                            })}
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <button
                            type="button"
                            onClick={openLogPast}
                            className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-5 py-2.5 text-sm font-black text-foreground transition hover:bg-muted"
                        >
                            <span className="material-symbols-outlined text-lg">
                                history_edu
                            </span>
                            {t('fitness.history.addPast')}
                        </button>
                        <Link
                            href="/fitness/gym"
                            className="glow-primary inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-black text-primary-foreground transition hover:bg-primary/90"
                        >
                            <span className="material-symbols-outlined text-lg">
                                arrow_back
                            </span>
                            {t('fitness.history.backToTraining')}
                        </Link>
                    </div>
                </div>

                {/* AI Analysis Section */}
                {aiEnabled && data.length > 0 && (
                    <div className="mb-6 rounded-2xl border border-border bg-card p-6">
                        <div className="mb-4 flex items-center gap-3">
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
                                <span className="material-symbols-outlined">
                                    auto_awesome
                                </span>
                            </div>
                            <div>
                                <h3 className="text-lg font-black text-foreground">
                                    {t('fitness.history.aiTitle')}
                                </h3>
                                <p className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('fitness.history.aiSubtitle')}
                                </p>
                            </div>
                        </div>

                        {loadingAiInsight && (
                            <div className="py-6 text-center">
                                <span className="material-symbols-outlined animate-spin text-3xl text-primary">
                                    progress_activity
                                </span>
                                <p className="mt-2 text-sm text-muted-foreground">
                                    {t('fitness.history.aiLoading')}
                                </p>
                            </div>
                        )}

                        {aiInsightError && (
                            <div className="rounded-xl border border-border bg-background p-4 text-center">
                                <p className="text-sm text-muted-foreground">
                                    {aiInsightError}
                                </p>
                                <button
                                    type="button"
                                    onClick={fetchAiInsight}
                                    className="mt-2 text-xs font-bold text-primary hover:underline"
                                >
                                    {t('fitness.history.tryAgain')}
                                </button>
                            </div>
                        )}

                        {!loadingAiInsight && !aiInsightError && !aiInsight && (
                            <div className="rounded-xl border border-dashed border-border bg-background p-5 text-center">
                                <p className="text-sm text-muted-foreground">
                                    {t('fitness.history.aiNoRequest')}
                                </p>
                                <button
                                    type="button"
                                    onClick={fetchAiInsight}
                                    className="glow-primary mt-3 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-primary px-5 py-2 text-xs font-black tracking-widest text-primary-foreground uppercase transition hover:bg-primary/90"
                                >
                                    {t('fitness.history.analyzeAi')}
                                </button>
                            </div>
                        )}

                        {aiInsight && (
                            <div className="rounded-xl border border-primary/20 bg-background p-5">
                                <div className="prose prose-invert prose-sm max-w-none">
                                    {aiInsight.split('\n').map((line, idx) => (
                                        <p
                                            key={idx}
                                            className="text-sm leading-relaxed text-muted-foreground"
                                        >
                                            {line}
                                        </p>
                                    ))}
                                </div>
                                <button
                                    type="button"
                                    onClick={fetchAiInsight}
                                    className="mt-4 text-xs font-bold text-primary hover:underline"
                                >
                                    {t('fitness.history.refresh')}
                                </button>
                            </div>
                        )}
                    </div>
                )}

                {(personalRecords ?? []).length > 0 && (
                    <div className="mb-6 rounded-2xl border border-border bg-card p-6">
                        <div className="mb-4 flex items-center gap-3">
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
                                <span className="material-symbols-outlined">
                                    emoji_events
                                </span>
                            </div>
                            <div>
                                <h3 className="text-lg font-black text-foreground">
                                    {t('fitness.history.prTitle')}
                                </h3>
                                <p className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('fitness.history.prSubtitle')}
                                </p>
                            </div>
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                            {(personalRecords ?? []).map((record) => (
                                <div
                                    key={record.id}
                                    className="rounded-xl border border-border bg-background p-4"
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="truncate text-sm font-bold text-foreground">
                                            {record.exercise?.name ??
                                                t(
                                                    'fitness.history.exerciseFallback',
                                                )}
                                        </span>
                                        <span className="rounded-full border border-primary/30 bg-primary/15 px-2 py-0.5 text-[10px] font-black tracking-widest text-primary uppercase">
                                            {prLabel(record.type, t)}
                                        </span>
                                    </div>
                                    <p className="mt-2 text-lg font-black text-foreground tabular-nums">
                                        {record.type === 'reps'
                                            ? `${record.reps} ${t('fitness.history.reps')}`
                                            : `${Number(record.value)} kg`}
                                        {record.type === 'one_rm' && (
                                            <span className="ml-1 text-xs font-bold text-muted-foreground">
                                                {t('fitness.history.est')}
                                            </span>
                                        )}
                                    </p>
                                    <p className="mt-1 text-[11px] font-medium text-muted-foreground">
                                        {formatDate(
                                            record.achieved_at,
                                            dateLocale,
                                        )}
                                    </p>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {repeatError && (
                    <div
                        role="alert"
                        className="flex items-center gap-3 rounded-2xl border border-primary/30 bg-primary/10 px-4 py-3 text-sm font-bold text-foreground"
                    >
                        <span className="material-symbols-outlined shrink-0 text-primary">
                            error
                        </span>
                        <span className="flex-1">{repeatError}</span>
                        <button
                            type="button"
                            onClick={clearRepeatError}
                            aria-label={t('fitness.history.closeNotice')}
                            className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground transition hover:text-foreground"
                        >
                            close
                        </button>
                    </div>
                )}

                <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-xl">
                    {/* Mobile cards (<md): misma data, sin tabla */}
                    <div className="block divide-y divide-border/60 md:hidden">
                        {data.length === 0 ? (
                            <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
                                <span className="material-symbols-outlined text-4xl text-muted-foreground/30">
                                    fitness_center
                                </span>
                                <p className="text-sm font-bold text-foreground">
                                    {t('fitness.history.empty')}
                                </p>
                                <p className="text-xs font-medium text-muted-foreground">
                                    {t('fitness.history.emptyDesc')}
                                </p>
                                <Link
                                    href="/fitness/gym"
                                    className="mt-2 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-primary px-4 py-2 text-xs font-black tracking-widest text-primary-foreground uppercase hover:bg-primary/90"
                                >
                                    {t('fitness.history.goToTrain')}
                                </Link>
                            </div>
                        ) : (
                            data.map((w) => {
                                const vol = calcVolume(w);
                                const sets = calcSets(w);
                                const expanded = expandedIds.has(w.id);
                                return (
                                    <div key={w.id} className="px-4 py-4">
                                        <div className="flex items-center gap-3">
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    toggleExpand(w.id)
                                                }
                                                title={
                                                    expanded
                                                        ? t(
                                                              'fitness.history.hideDetail',
                                                          )
                                                        : t(
                                                              'fitness.history.viewDetail',
                                                          )
                                                }
                                                aria-expanded={expanded}
                                                aria-label={
                                                    expanded
                                                        ? t(
                                                              'fitness.history.hideDetail',
                                                          )
                                                        : t(
                                                              'fitness.history.viewDetail',
                                                          )
                                                }
                                                className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border transition ${expanded ? 'border-primary/40 bg-primary/15 text-primary' : 'border-border bg-background text-muted-foreground hover:text-foreground'}`}
                                            >
                                                <span
                                                    className={`material-symbols-outlined text-base transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`}
                                                >
                                                    expand_more
                                                </span>
                                            </button>
                                            <div className="flex min-w-0 flex-1 flex-col">
                                                <span className="truncate text-[13px] font-bold text-foreground">
                                                    {formatDate(
                                                        w.ended_at ||
                                                            w.started_at,
                                                        dateLocale,
                                                    )}
                                                </span>
                                                <span className="truncate text-[11px] font-medium text-muted-foreground">
                                                    {w.routine?.name ??
                                                        t(
                                                            'fitness.history.quickSession',
                                                        )}{' '}
                                                    · ID #{w.id}
                                                </span>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => handleRepeat(w)}
                                                title={t(
                                                    'fitness.history.repeatTitle',
                                                )}
                                                aria-label={t(
                                                    'fitness.history.repeatTitle',
                                                )}
                                                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground transition hover:border-primary/40 hover:bg-primary/15 hover:text-primary"
                                            >
                                                <span className="material-symbols-outlined text-base">
                                                    refresh
                                                </span>
                                            </button>
                                        </div>
                                        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                                            <div className="rounded-lg border border-border/60 bg-background px-2 py-2">
                                                <p className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                                    {t(
                                                        'fitness.history.volume',
                                                    )}
                                                </p>
                                                <p className="mt-0.5 text-sm font-black text-foreground tabular-nums">
                                                    {vol.toLocaleString()}{' '}
                                                    <span className="text-[10px] font-bold text-muted-foreground">
                                                        kg
                                                    </span>
                                                </p>
                                            </div>
                                            <div className="rounded-lg border border-border/60 bg-background px-2 py-2">
                                                <p className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                                    {t('fitness.history.sets')}
                                                </p>
                                                <p className="mt-0.5 text-sm font-black text-primary tabular-nums">
                                                    {sets}
                                                </p>
                                            </div>
                                            <div className="rounded-lg border border-border/60 bg-background px-2 py-2">
                                                <p className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                                    {t(
                                                        'fitness.history.exercisesShort',
                                                    )}
                                                </p>
                                                <p className="mt-0.5 text-sm font-black text-foreground tabular-nums">
                                                    {w.exercises.length}
                                                </p>
                                            </div>
                                        </div>
                                        {expanded && (
                                            <div className="mt-3 grid gap-2 rounded-xl border border-border bg-background p-3">
                                                {(w.exercises ?? []).length ===
                                                0 ? (
                                                    <p className="text-sm font-medium text-muted-foreground">
                                                        {t(
                                                            'fitness.history.noExercises',
                                                        )}
                                                    </p>
                                                ) : (
                                                    (w.exercises ?? []).map(
                                                        (ex) => (
                                                            <div
                                                                key={ex.id}
                                                                className="rounded-lg border border-border/70 bg-card p-3"
                                                            >
                                                                <p className="flex items-center gap-2 text-sm font-black text-foreground">
                                                                    <span className="material-symbols-outlined text-base text-primary">
                                                                        exercise
                                                                    </span>
                                                                    {ex.exercise
                                                                        ?.name ??
                                                                        t(
                                                                            'fitness.history.exerciseId',
                                                                            {
                                                                                id: ex.exercise_id,
                                                                            },
                                                                        )}
                                                                </p>
                                                                <ul className="mt-2 space-y-1">
                                                                    {ex.sets.map(
                                                                        (
                                                                            s,
                                                                            idx,
                                                                        ) => (
                                                                            <li
                                                                                key={
                                                                                    s.id
                                                                                }
                                                                                className="flex items-center justify-between gap-2 text-xs font-medium text-muted-foreground"
                                                                            >
                                                                                <span className="tabular-nums">
                                                                                    {setLabel(
                                                                                        s,
                                                                                        idx,
                                                                                    )}
                                                                                </span>
                                                                                {s.completed && (
                                                                                    <span className="rounded-full border border-primary/30 bg-primary/15 px-2 py-0.5 text-[10px] font-black tracking-widest text-primary uppercase">
                                                                                        {t(
                                                                                            'fitness.history.completed',
                                                                                        )}
                                                                                    </span>
                                                                                )}
                                                                            </li>
                                                                        ),
                                                                    )}
                                                                </ul>
                                                            </div>
                                                        ),
                                                    )
                                                )}
                                            </div>
                                        )}
                                    </div>
                                );
                            })
                        )}
                    </div>
                    <div className="hidden overflow-x-auto md:block">
                        <table className="w-full text-left text-sm">
                            <thead className="border-b border-border bg-background">
                                <tr className="text-[11px] font-black tracking-widest text-muted-foreground uppercase">
                                    <th className="px-5 py-4 whitespace-nowrap">
                                        {t('fitness.history.col.date')}
                                    </th>
                                    <th className="px-5 py-4 whitespace-nowrap">
                                        {t('fitness.history.col.routine')}
                                    </th>
                                    <th className="px-5 py-4 text-right whitespace-nowrap">
                                        {t('fitness.history.col.volume')}
                                    </th>
                                    <th className="px-5 py-4 text-center whitespace-nowrap">
                                        {t('fitness.history.col.sets')}
                                    </th>
                                    <th className="px-5 py-4 text-center whitespace-nowrap">
                                        {t('fitness.history.col.exercises')}
                                    </th>
                                    <th className="px-5 py-4 text-right whitespace-nowrap">
                                        {t('fitness.history.col.actions')}
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border/60">
                                {data.length === 0 ? (
                                    <tr>
                                        <td
                                            colSpan={6}
                                            className="px-6 py-16 text-center"
                                        >
                                            <div className="flex flex-col items-center gap-3">
                                                <span className="material-symbols-outlined text-4xl text-muted-foreground/30">
                                                    fitness_center
                                                </span>
                                                <p className="text-sm font-bold text-foreground">
                                                    {t('fitness.history.empty')}
                                                </p>
                                                <p className="max-w-sm text-xs font-medium text-muted-foreground">
                                                    {t(
                                                        'fitness.history.emptyDescPrefix',
                                                    )}{' '}
                                                    <code className="rounded border border-border bg-background px-1 py-0.5">
                                                        ended_at
                                                    </code>{' '}
                                                    {t(
                                                        'fitness.history.emptyDescSuffix',
                                                    )}
                                                </p>
                                                <Link
                                                    href="/fitness/gym"
                                                    className="mt-2 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-xs font-black tracking-widest text-primary-foreground uppercase hover:bg-primary/90"
                                                >
                                                    {t(
                                                        'fitness.history.goToTrain',
                                                    )}
                                                </Link>
                                            </div>
                                        </td>
                                    </tr>
                                ) : (
                                    data.map((w) => {
                                        const vol = calcVolume(w);
                                        const sets = calcSets(w);
                                        const expanded = expandedIds.has(w.id);
                                        return (
                                            <Fragment key={w.id}>
                                                <tr className="transition hover:bg-white/[0.04]">
                                                    <td className="px-5 py-4 whitespace-nowrap">
                                                        <div className="flex items-center gap-3">
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    toggleExpand(
                                                                        w.id,
                                                                    )
                                                                }
                                                                title={
                                                                    expanded
                                                                        ? t(
                                                                              'fitness.history.hideDetail',
                                                                          )
                                                                        : t(
                                                                              'fitness.history.viewDetail',
                                                                          )
                                                                }
                                                                aria-expanded={
                                                                    expanded
                                                                }
                                                                className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition ${expanded ? 'border-primary/40 bg-primary/15 text-primary' : 'border-border bg-background text-muted-foreground hover:text-foreground'}`}
                                                            >
                                                                <span
                                                                    className={`material-symbols-outlined text-base transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`}
                                                                >
                                                                    expand_more
                                                                </span>
                                                            </button>
                                                            <div className="flex flex-col">
                                                                <span className="text-[13px] font-bold text-foreground">
                                                                    {formatDate(
                                                                        w.ended_at ||
                                                                            w.started_at,
                                                                        dateLocale,
                                                                    )}
                                                                </span>
                                                                <span className="text-[11px] font-medium text-muted-foreground">
                                                                    ID #{w.id}
                                                                </span>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="px-5 py-4 whitespace-nowrap">
                                                        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1 text-xs font-bold text-foreground">
                                                            <span className="material-symbols-outlined text-sm text-primary">
                                                                exercise
                                                            </span>
                                                            {w.routine?.name ??
                                                                t(
                                                                    'fitness.history.quickSession',
                                                                )}
                                                        </span>
                                                    </td>
                                                    <td className="px-5 py-4 text-right whitespace-nowrap">
                                                        <span className="font-black text-foreground tabular-nums">
                                                            {vol.toLocaleString()}{' '}
                                                            <span className="text-xs font-bold text-muted-foreground">
                                                                kg
                                                            </span>
                                                        </span>
                                                    </td>
                                                    <td className="px-5 py-4 text-center whitespace-nowrap">
                                                        <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-full border border-primary/20 bg-primary/15 px-2 text-xs font-black text-primary">
                                                            {sets}
                                                        </span>
                                                    </td>
                                                    <td className="px-5 py-4 text-center whitespace-nowrap">
                                                        <span className="text-xs font-bold text-muted-foreground">
                                                            {w.exercises.length}
                                                        </span>
                                                    </td>
                                                    <td className="px-5 py-4 text-right whitespace-nowrap">
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                handleRepeat(w)
                                                            }
                                                            title={t(
                                                                'fitness.history.repeatTitle',
                                                            )}
                                                            aria-label={t(
                                                                'fitness.history.repeatTitle',
                                                            )}
                                                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground transition hover:border-primary/40 hover:bg-primary/15 hover:text-primary"
                                                        >
                                                            <span className="material-symbols-outlined text-base">
                                                                refresh
                                                            </span>
                                                        </button>
                                                    </td>
                                                </tr>
                                                {expanded && (
                                                    <tr className="bg-background/60">
                                                        <td
                                                            colSpan={6}
                                                            className="px-5 pt-1 pb-5"
                                                        >
                                                            <div className="grid gap-3 rounded-xl border border-border bg-card p-4 lg:grid-cols-2 xl:grid-cols-3">
                                                                {(
                                                                    w.exercises ??
                                                                    []
                                                                ).length ===
                                                                0 ? (
                                                                    <p className="text-sm font-medium text-muted-foreground">
                                                                        {t(
                                                                            'fitness.history.noExercises',
                                                                        )}
                                                                    </p>
                                                                ) : (
                                                                    (
                                                                        w.exercises ??
                                                                        []
                                                                    ).map(
                                                                        (
                                                                            ex,
                                                                        ) => (
                                                                            <div
                                                                                key={
                                                                                    ex.id
                                                                                }
                                                                                className="rounded-lg border border-border/70 bg-background p-3"
                                                                            >
                                                                                <p className="flex items-center gap-2 text-sm font-black text-foreground">
                                                                                    <span className="material-symbols-outlined text-base text-primary">
                                                                                        exercise
                                                                                    </span>
                                                                                    {ex
                                                                                        .exercise
                                                                                        ?.name ??
                                                                                        t(
                                                                                            'fitness.history.exerciseId',
                                                                                            {
                                                                                                id: ex.exercise_id,
                                                                                            },
                                                                                        )}
                                                                                </p>
                                                                                <ul className="mt-2 space-y-1">
                                                                                    {ex.sets.map(
                                                                                        (
                                                                                            s,
                                                                                            idx,
                                                                                        ) => (
                                                                                            <li
                                                                                                key={
                                                                                                    s.id
                                                                                                }
                                                                                                className="flex items-center justify-between gap-2 text-xs font-medium text-muted-foreground"
                                                                                            >
                                                                                                <span className="tabular-nums">
                                                                                                    {setLabel(
                                                                                                        s,
                                                                                                        idx,
                                                                                                    )}
                                                                                                </span>
                                                                                                {s.completed && (
                                                                                                    <span className="rounded-full border border-primary/30 bg-primary/15 px-2 py-0.5 text-[10px] font-black tracking-widest text-primary uppercase">
                                                                                                        {t(
                                                                                                            'fitness.history.completed',
                                                                                                        )}
                                                                                                    </span>
                                                                                                )}
                                                                                            </li>
                                                                                        ),
                                                                                    )}
                                                                                </ul>
                                                                            </div>
                                                                        ),
                                                                    )
                                                                )}
                                                            </div>
                                                        </td>
                                                    </tr>
                                                )}
                                            </Fragment>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Paginación Ember */}
                    {workouts.links && workouts.links.length > 3 && (
                        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-background/50 px-4 py-3">
                            <span className="text-xs font-bold text-muted-foreground">
                                {t('fitness.history.pageInfo', {
                                    current: workouts.current_page,
                                    last: workouts.last_page,
                                    total: workouts.total,
                                })}
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                                {workouts.links.map((link, idx) => {
                                    const isDisabled = !link.url;
                                    const label = link.label
                                        .replace('&laquo;', '«')
                                        .replace('&raquo;', '»');
                                    return (
                                        <button
                                            key={`${link.label}-${idx}`}
                                            disabled={isDisabled}
                                            onClick={() =>
                                                link.url &&
                                                router.get(
                                                    link.url,
                                                    {},
                                                    { preserveScroll: true },
                                                )
                                            }
                                            className={`min-h-[44px] min-w-9 rounded-lg border px-3 py-1.5 text-xs font-black transition ${link.active ? 'border-primary bg-primary text-primary-foreground shadow' : isDisabled ? 'cursor-not-allowed border-border bg-card text-muted-foreground/40' : 'border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground'}`}
                                            dangerouslySetInnerHTML={{
                                                __html: label,
                                            }}
                                        />
                                    );
                                })}
                            </div>
                        </div>
                    )}
                </div>

                <p className="text-center text-[11px] font-bold tracking-widest text-muted-foreground/60 uppercase">
                    {t('fitness.history.footer')}
                </p>
            </div>

            {/* Modal Agregar entrenamiento anterior */}
            <Dialog open={logPastOpen} onOpenChange={setLogPastOpen}>
                <DialogContent className="border-border bg-card text-foreground sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-foreground">
                            <span className="material-symbols-outlined text-primary">
                                history_edu
                            </span>
                            {t('fitness.history.addPast')}
                        </DialogTitle>
                        <DialogDescription className="text-muted-foreground">
                            {t('fitness.history.logPastDesc')}
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submitLogPast} className="space-y-4">
                        <div className="space-y-2">
                            <Label className="text-muted-foreground">
                                {t('fitness.history.routine')}
                            </Label>
                            <Select
                                value={logForm.routine_id}
                                onValueChange={(v) =>
                                    setLogForm('routine_id', v)
                                }
                            >
                                <SelectTrigger className="h-11 border-border bg-background text-base text-foreground">
                                    <SelectValue
                                        placeholder={t(
                                            'fitness.history.quickSession',
                                        )}
                                    />
                                </SelectTrigger>
                                <SelectContent className="border-border bg-background text-foreground">
                                    <SelectItem
                                        value={QUICK_SESSION}
                                        className="focus:bg-muted focus:text-foreground"
                                    >
                                        {t('fitness.history.quickSession')}
                                    </SelectItem>
                                    {routines.map((r) => (
                                        <SelectItem
                                            key={r.id}
                                            value={String(r.id)}
                                            className="focus:bg-muted focus:text-foreground"
                                        >
                                            {r.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            {errors.routine_id && (
                                <p className="text-xs text-primary">
                                    {errors.routine_id}
                                </p>
                            )}
                        </div>
                        <div className="space-y-2">
                            <Label className="text-muted-foreground">
                                {t('fitness.history.dateTime')}
                            </Label>
                            <Input
                                type="datetime-local"
                                value={logForm.started_at}
                                max={toLocalInputValue(new Date())}
                                onChange={(e) =>
                                    setLogForm('started_at', e.target.value)
                                }
                                className="h-11 border-border bg-background text-base text-foreground [color-scheme:dark]"
                                required
                            />
                            {errors.started_at && (
                                <p className="text-xs text-primary">
                                    {errors.started_at}
                                </p>
                            )}
                        </div>
                        <div className="space-y-2">
                            <Label className="text-muted-foreground">
                                {t('fitness.history.notes')}
                            </Label>
                            <Textarea
                                value={logForm.notes}
                                onChange={(e) =>
                                    setLogForm('notes', e.target.value)
                                }
                                placeholder={t('fitness.history.optional')}
                                className="min-h-[44px] border-border bg-background text-base text-foreground placeholder:text-muted-foreground/60"
                            />
                            {errors.notes && (
                                <p className="text-xs text-primary">
                                    {errors.notes}
                                </p>
                            )}
                        </div>
                        <DialogFooter className="gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setLogPastOpen(false)}
                                className="min-h-[44px] border-border bg-transparent text-muted-foreground hover:bg-background hover:text-foreground"
                            >
                                {t('common.cancel')}
                            </Button>
                            <Button
                                type="submit"
                                disabled={processing}
                                className="min-h-[44px] bg-primary font-black text-primary-foreground hover:bg-primary/90"
                            >
                                {processing
                                    ? t('fitness.history.saving')
                                    : t('fitness.history.add')}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}
