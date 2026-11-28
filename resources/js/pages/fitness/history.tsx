import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { Fragment, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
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
    return (w.exercises ?? []).reduce((acc, ex) => acc + (ex.sets?.length ?? 0), 0);
}

function formatDate(dt: string): string {
    if (!dt) return '—';
    try {
        return new Date(dt).toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    } catch {
        return dt.slice(0, 10);
    }
}

function prLabel(type: string): string {
    if (type === 'one_rm') return '1RM';
    if (type === 'reps') return 'Reps';
    return 'Peso';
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
    const parts = [`${s.set_number ?? idx + 1} · ${weight === '—' ? '—' : `${weight} kg`} × ${fmtNumber(s.reps)}`];
    const rpe = fmtNumber(s.rpe);
    if (rpe !== '—') {
        parts.push(`· ${rpe}`);
    }
    return parts.join(' ');
}

export default function History({ workouts, personalRecords, routines = [] }: Props) {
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
    const { data: logForm, setData: setLogForm, post, transform, processing, errors, clearErrors } = useForm({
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
            routine_id: data.routine_id === QUICK_SESSION ? null : Number(data.routine_id),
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
        if (confirm('¿Repetir este entrenamiento? Se creará una nueva sesión activa con los mismos ejercicios.')) {
            setRepeatError('');
            router.post(`/gym/workouts/${w.id}/repeat`, {}, {
                onSuccess: () => router.visit('/fitness/gym'),
                onError: (errors) => {
                    const workoutErr = errors?.workout;
                    const message = typeof workoutErr === 'string' && workoutErr
                        ? workoutErr
                        : 'No se pudo repetir el entrenamiento. Ya tenés un entrenamiento activo.';
                    setRepeatError(message);
                },
            });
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
                    setAiInsightError(result.message || 'No insights available.');
                }
            } else {
                setAiInsightError('Failed to fetch insights.');
            }
        } catch {
            setAiInsightError('Network error. Please try again.');
        } finally {
            setLoadingAiInsight(false);
        }
    };

    return (
        <>
            <Head title="Historial — Entrenamientos" />
            <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-6 lg:p-8 animate-in fade-in duration-500">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                        <h1 className="text-3xl font-black tracking-tight text-foreground flex items-center gap-3">
                            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/15 border border-primary/30 text-primary">
                                <span className="material-symbols-outlined">history</span>
                            </span>
                            Historial
                        </h1>
                        <p className="mt-2 text-sm font-medium text-muted-foreground">
                            {workouts.total} entrenamientos completados · paginado 10 por página
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <button
                            type="button"
                            onClick={openLogPast}
                            className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-5 py-2.5 text-sm font-black text-foreground transition hover:bg-muted"
                        >
                            <span className="material-symbols-outlined text-lg">history_edu</span>
                            Agregar entrenamiento anterior
                        </button>
                        <Link href="/fitness/gym" className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-black text-primary-foreground glow-primary hover:bg-primary/90 transition">
                            <span className="material-symbols-outlined text-lg">arrow_back</span>
                            Volver a Entrenamiento
                        </Link>
                    </div>
                </div>

                {/* AI Analysis Section */}
                {aiEnabled && data.length > 0 && (
                    <div className="bg-card border border-border rounded-2xl p-6 mb-6">
                        <div className="flex items-center gap-3 mb-4">
                            <div className="h-10 w-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                                <span className="material-symbols-outlined">auto_awesome</span>
                            </div>
                            <div>
                                <h3 className="text-lg font-black text-foreground">AI Analysis</h3>
                                <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Insights from your workout history</p>
                            </div>
                        </div>

                        {loadingAiInsight && (
                            <div className="text-center py-6">
                                <span className="material-symbols-outlined animate-spin text-primary text-3xl">progress_activity</span>
                                <p className="text-sm text-muted-foreground mt-2">Analyzing your workouts...</p>
                            </div>
                        )}

                        {aiInsightError && (
                            <div className="bg-background rounded-xl border border-border p-4 text-center">
                                <p className="text-sm text-muted-foreground">{aiInsightError}</p>
                                <button
                                    type="button"
                                    onClick={fetchAiInsight}
                                    className="mt-2 text-xs font-bold text-primary hover:underline"
                                >
                                    Try Again
                                </button>
                            </div>
                        )}

                        {!loadingAiInsight && !aiInsightError && !aiInsight && (
                            <div className="bg-background rounded-xl border border-dashed border-border p-5 text-center">
                                <p className="text-sm text-muted-foreground">Todavía no pediste el análisis de tus entrenamientos.</p>
                                <button
                                    type="button"
                                    onClick={fetchAiInsight}
                                    className="mt-3 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-primary px-5 py-2 text-xs font-black uppercase tracking-widest text-primary-foreground glow-primary transition hover:bg-primary/90"
                                >
                                    Analizar con IA
                                </button>
                            </div>
                        )}

                        {aiInsight && (
                            <div className="bg-background rounded-xl border border-primary/20 p-5">
                                <div className="prose prose-invert prose-sm max-w-none">
                                    {aiInsight.split('\n').map((line, idx) => (
                                        <p key={idx} className="text-sm text-muted-foreground leading-relaxed">{line}</p>
                                    ))}
                                </div>
                                <button
                                    type="button"
                                    onClick={fetchAiInsight}
                                    className="mt-4 text-xs font-bold text-primary hover:underline"
                                >
                                    Refresh Analysis
                                </button>
                            </div>
                        )}
                    </div>
                )}

                {(personalRecords ?? []).length > 0 && (
                    <div className="bg-card border border-border rounded-2xl p-6 mb-6">
                        <div className="flex items-center gap-3 mb-4">
                            <div className="h-10 w-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                                <span className="material-symbols-outlined">emoji_events</span>
                            </div>
                            <div>
                                <h3 className="text-lg font-black text-foreground">PR Timeline</h3>
                                <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Récords personales</p>
                            </div>
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                            {(personalRecords ?? []).map((record) => (
                                <div key={record.id} className="rounded-xl border border-border bg-background p-4">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-sm font-bold text-foreground truncate">{record.exercise?.name ?? 'Ejercicio'}</span>
                                        <span className="rounded-full bg-primary/15 border border-primary/30 px-2 py-0.5 text-[10px] font-black uppercase tracking-widest text-primary">{prLabel(record.type)}</span>
                                    </div>
                                    <p className="mt-2 text-lg font-black text-foreground tabular-nums">
                                        {record.type === 'reps' ? `${record.reps} reps` : `${Number(record.value)} kg`}
                                        {record.type === 'one_rm' && <span className="ml-1 text-xs font-bold text-muted-foreground">1RM est.</span>}
                                    </p>
                                    <p className="mt-1 text-[11px] font-medium text-muted-foreground">{formatDate(record.achieved_at)}</p>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {repeatError && (
                    <div role="alert" className="flex items-center gap-3 rounded-2xl border border-primary/30 bg-primary/10 px-4 py-3 text-sm font-bold text-primary-foreground">
                        <span className="material-symbols-outlined text-primary shrink-0">error</span>
                        <span className="flex-1">{repeatError}</span>
                        <button
                            type="button"
                            onClick={clearRepeatError}
                            aria-label="Cerrar aviso"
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
                                <span className="material-symbols-outlined text-4xl text-muted-foreground/30">fitness_center</span>
                                <p className="text-sm font-bold text-foreground">Aún sin entrenamientos finalizados</p>
                                <p className="text-xs font-medium text-muted-foreground">Completa un workout (Finish Workout) para verlo aquí.</p>
                                <Link href="/fitness/gym" className="mt-2 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-primary px-4 py-2 text-xs font-black uppercase tracking-widest text-primary-foreground hover:bg-primary/90">
                                    Ir a Entrenar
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
                                                onClick={() => toggleExpand(w.id)}
                                                title={expanded ? 'Ocultar detalle' : 'Ver detalle'}
                                                aria-expanded={expanded}
                                                aria-label={expanded ? 'Ocultar detalle' : 'Ver detalle'}
                                                className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border transition ${expanded ? 'border-primary/40 bg-primary/15 text-primary' : 'border-border bg-background text-muted-foreground hover:text-primary-foreground'}`}
                                            >
                                                <span className={`material-symbols-outlined text-base transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`}>expand_more</span>
                                            </button>
                                            <div className="flex min-w-0 flex-1 flex-col">
                                                <span className="truncate text-[13px] font-bold text-foreground">{formatDate(w.ended_at || w.started_at)}</span>
                                                <span className="truncate text-[11px] font-medium text-muted-foreground">{w.routine?.name ?? 'Quick Session'} · ID #{w.id}</span>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => handleRepeat(w)}
                                                title="Repetir este entrenamiento"
                                                aria-label="Repetir este entrenamiento"
                                                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground transition hover:border-primary/40 hover:bg-primary/15 hover:text-primary"
                                            >
                                                <span className="material-symbols-outlined text-base">refresh</span>
                                            </button>
                                        </div>
                                        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                                            <div className="rounded-lg border border-border/60 bg-background px-2 py-2">
                                                <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Volumen</p>
                                                <p className="mt-0.5 text-sm font-black tabular-nums text-foreground">{vol.toLocaleString()} <span className="text-[10px] font-bold text-muted-foreground">kg</span></p>
                                            </div>
                                            <div className="rounded-lg border border-border/60 bg-background px-2 py-2">
                                                <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Sets</p>
                                                <p className="mt-0.5 text-sm font-black tabular-nums text-primary">{sets}</p>
                                            </div>
                                            <div className="rounded-lg border border-border/60 bg-background px-2 py-2">
                                                <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Ejs.</p>
                                                <p className="mt-0.5 text-sm font-black tabular-nums text-foreground">{w.exercises.length}</p>
                                            </div>
                                        </div>
                                        {expanded && (
                                            <div className="mt-3 grid gap-2 rounded-xl border border-border bg-background p-3">
                                                {(w.exercises ?? []).length === 0 ? (
                                                    <p className="text-sm font-medium text-muted-foreground">Sin ejercicios registrados.</p>
                                                ) : (
                                                    (w.exercises ?? []).map((ex) => (
                                                        <div key={ex.id} className="rounded-lg border border-border/70 bg-card p-3">
                                                            <p className="flex items-center gap-2 text-sm font-black text-foreground">
                                                                                <span className="material-symbols-outlined text-base text-primary">exercise</span>
                                                                                {ex.exercise?.name ?? `Ejercicio #${ex.exercise_id}`}
                                                            </p>
                                                            <ul className="mt-2 space-y-1">
                                                                                {ex.sets.map((s, idx) => (
                                                                                    <li key={s.id} className="flex items-center justify-between gap-2 text-xs font-medium text-muted-foreground">
                                                                                        <span className="tabular-nums">{setLabel(s, idx)}</span>
                                                                                        {s.completed && (
                                                                                            <span className="rounded-full border border-primary/30 bg-primary/15 px-2 py-0.5 text-[10px] font-black uppercase tracking-widest text-primary">completado</span>
                                                                                        )}
                                                                                    </li>
                                                                                ))}
                                                            </ul>
                                                        </div>
                                                    ))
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
                            <thead className="bg-background border-b border-border">
                                <tr className="text-[11px] font-black uppercase tracking-widest text-muted-foreground">
                                    <th className="px-5 py-4 whitespace-nowrap">Fecha</th>
                                    <th className="px-5 py-4 whitespace-nowrap">Rutina</th>
                                    <th className="px-5 py-4 whitespace-nowrap text-right">Volumen</th>
                                    <th className="px-5 py-4 whitespace-nowrap text-center">Sets</th>
                                    <th className="px-5 py-4 whitespace-nowrap text-center">Ejercicios</th>
                                    <th className="px-5 py-4 whitespace-nowrap text-right">Acciones</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border/60">
                                {data.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="px-6 py-16 text-center">
                                            <div className="flex flex-col items-center gap-3">
                                                <span className="material-symbols-outlined text-4xl text-muted-foreground/30">fitness_center</span>
                                                <p className="text-sm font-bold text-foreground">Aún sin entrenamientos finalizados</p>
                                                <p className="text-xs font-medium text-muted-foreground max-w-sm">Completa un workout (Finish Workout) para verlo aquí. El historial solo muestra workouts con <code className="px-1 py-0.5 rounded bg-background border border-border">ended_at</code> no nulo.</p>
                                                <Link href="/fitness/gym" className="mt-2 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-xs font-black uppercase tracking-widest text-primary-foreground hover:bg-primary/90">
                                                    Ir a Entrenar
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
                                                <tr className="hover:bg-white/[0.04] transition">
                                                    <td className="px-5 py-4 whitespace-nowrap">
                                                        <div className="flex items-center gap-3">
                                                            <button
                                                                type="button"
                                                                onClick={() => toggleExpand(w.id)}
                                                                title={expanded ? 'Ocultar detalle' : 'Ver detalle'}
                                                                aria-expanded={expanded}
                                                                className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition ${expanded ? 'border-primary/40 bg-primary/15 text-primary' : 'border-border bg-background text-muted-foreground hover:text-primary-foreground'}`}
                                                            >
                                                                <span className={`material-symbols-outlined text-base transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`}>expand_more</span>
                                                            </button>
                                                            <div className="flex flex-col">
                                                                <span className="font-bold text-foreground text-[13px]">{formatDate(w.ended_at || w.started_at)}</span>
                                                                <span className="text-[11px] font-medium text-muted-foreground">ID #{w.id}</span>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="px-5 py-4 whitespace-nowrap">
                                                        <span className="inline-flex items-center gap-1.5 rounded-full bg-background border border-border px-3 py-1 text-xs font-bold text-foreground">
                                                            <span className="material-symbols-outlined text-sm text-primary">exercise</span>
                                                            {w.routine?.name ?? 'Quick Session'}
                                                        </span>
                                                    </td>
                                                    <td className="px-5 py-4 whitespace-nowrap text-right">
                                                        <span className="font-black text-foreground tabular-nums">{vol.toLocaleString()} <span className="text-xs font-bold text-muted-foreground">kg</span></span>
                                                    </td>
                                                    <td className="px-5 py-4 whitespace-nowrap text-center">
                                                        <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-full bg-primary/15 border border-primary/20 px-2 text-xs font-black text-primary">{sets}</span>
                                                    </td>
                                                    <td className="px-5 py-4 whitespace-nowrap text-center">
                                                        <span className="text-xs font-bold text-muted-foreground">{w.exercises.length}</span>
                                                    </td>
                                                    <td className="px-5 py-4 whitespace-nowrap text-right">
                                                        <button
                                                            type="button"
                                                            onClick={() => handleRepeat(w)}
                                                            title="Repetir este entrenamiento"
                                                            aria-label="Repetir este entrenamiento"
                                                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground transition hover:border-primary/40 hover:bg-primary/15 hover:text-primary"
                                                        >
                                                            <span className="material-symbols-outlined text-base">refresh</span>
                                                        </button>
                                                    </td>
                                                </tr>
                                                {expanded && (
                                                    <tr className="bg-background/60">
                                                        <td colSpan={6} className="px-5 pt-1 pb-5">
                                                            <div className="grid gap-3 rounded-xl border border-border bg-card p-4 lg:grid-cols-2 xl:grid-cols-3">
                                                                {(w.exercises ?? []).length === 0 ? (
                                                                    <p className="text-sm font-medium text-muted-foreground">Sin ejercicios registrados.</p>
                                                                ) : (
                                                                    (w.exercises ?? []).map((ex) => (
                                                                        <div key={ex.id} className="rounded-lg border border-border/70 bg-background p-3">
                                                                            <p className="flex items-center gap-2 text-sm font-black text-foreground">
                                                                                <span className="material-symbols-outlined text-base text-primary">exercise</span>
                                                                                {ex.exercise?.name ?? `Ejercicio #${ex.exercise_id}`}
                                                                            </p>
                                                                            <ul className="mt-2 space-y-1">
                                                                                {ex.sets.map((s, idx) => (
                                                                                    <li key={s.id} className="flex items-center justify-between gap-2 text-xs font-medium text-muted-foreground">
                                                                                        <span className="tabular-nums">{setLabel(s, idx)}</span>
                                                                                        {s.completed && (
                                                                                            <span className="rounded-full bg-primary/15 border border-primary/30 px-2 py-0.5 text-[10px] font-black uppercase tracking-widest text-primary">completado</span>
                                                                                        )}
                                                                                    </li>
                                                                                ))}
                                                                            </ul>
                                                                        </div>
                                                                    ))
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
                                Página {workouts.current_page} de {workouts.last_page} · {workouts.total} total
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                                {workouts.links.map((link, idx) => {
                                    const isDisabled = !link.url;
                                    const label = link.label.replace('&laquo;', '«').replace('&raquo;', '»');
                                    return (
                                        <button
                                            key={`${link.label}-${idx}`}
                                            disabled={isDisabled}
                                            onClick={() => link.url && router.get(link.url, {}, { preserveScroll: true })}
                                            className={`min-h-[44px] min-w-9 rounded-lg px-3 py-1.5 text-xs font-black border transition ${link.active ? 'bg-primary border-primary text-primary-foreground shadow' : isDisabled ? 'bg-card border-border text-muted-foreground/40 cursor-not-allowed' : 'bg-card border-border text-muted-foreground hover:bg-muted hover:text-primary-foreground'}`}
                                            dangerouslySetInnerHTML={{ __html: label }}
                                        />
                                    );
                                })}
                            </div>
                        </div>
                    )}
                </div>

                <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground/60 text-center">
                    Historial vía WorkoutController@history · Inertia paginate(10) · Ember palette #EF4444
                </p>
            </div>

            {/* Modal Agregar entrenamiento anterior */}
            <Dialog open={logPastOpen} onOpenChange={setLogPastOpen}>
                <DialogContent className="bg-card border-border text-foreground sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-foreground">
                            <span className="material-symbols-outlined text-primary">history_edu</span>
                            Agregar entrenamiento anterior
                        </DialogTitle>
                        <DialogDescription className="text-muted-foreground">
                            Registrá una sesión que ya completaste en una fecha pasada.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submitLogPast} className="space-y-4">
                        <div className="space-y-2">
                            <Label className="text-muted-foreground">Rutina</Label>
                            <Select value={logForm.routine_id} onValueChange={(v) => setLogForm('routine_id', v)}>
                                <SelectTrigger className="bg-background border-border text-foreground h-11 text-base">
                                    <SelectValue placeholder="Sesión rápida" />
                                </SelectTrigger>
                                <SelectContent className="bg-background border-border text-foreground">
                                    <SelectItem value={QUICK_SESSION} className="focus:bg-muted focus:text-foreground">Sesión rápida</SelectItem>
                                    {routines.map((r) => (
                                        <SelectItem key={r.id} value={String(r.id)} className="focus:bg-muted focus:text-foreground">{r.name}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            {errors.routine_id && <p className="text-xs text-primary">{errors.routine_id}</p>}
                        </div>
                        <div className="space-y-2">
                            <Label className="text-muted-foreground">Fecha y hora</Label>
                            <Input
                                type="datetime-local"
                                value={logForm.started_at}
                                max={toLocalInputValue(new Date())}
                                onChange={(e) => setLogForm('started_at', e.target.value)}
                                className="bg-background border-border text-foreground [color-scheme:dark] h-11 text-base"
                                required
                            />
                            {errors.started_at && <p className="text-xs text-primary">{errors.started_at}</p>}
                        </div>
                        <div className="space-y-2">
                            <Label className="text-muted-foreground">Notas</Label>
                            <Textarea
                                value={logForm.notes}
                                onChange={(e) => setLogForm('notes', e.target.value)}
                                placeholder="Opcional"
                                className="bg-background border-border text-foreground placeholder:text-muted-foreground/60 text-base min-h-[44px]"
                            />
                            {errors.notes && <p className="text-xs text-primary">{errors.notes}</p>}
                        </div>
                        <DialogFooter className="gap-2">
                            <Button type="button" variant="outline" onClick={() => setLogPastOpen(false)} className="border-border bg-transparent text-muted-foreground hover:bg-background hover:text-foreground min-h-[44px]">
                                Cancelar
                            </Button>
                            <Button type="submit" disabled={processing} className="bg-primary hover:bg-primary/90 text-primary-foreground font-black min-h-[44px]">
                                {processing ? 'Guardando…' : 'Agregar'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}
