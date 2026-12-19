import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { useEffect, useState, useMemo, useRef } from 'react';
import { ModuleAiButton } from '@/components/ai/module-ai-button';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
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
import type { TranslationKey } from '@/lib/i18n';
import { useTranslation } from '@/lib/i18n';

interface Set {
    id: number;
    set_number: number;
    weight: string;
    reps: string;
    rpe: string;
    completed: boolean;
    is_pr?: boolean;
}

interface WorkoutExercise {
    id: number;
    exercise_id: number;
    exercise: {
        id: number;
        name: string;
        muscle_group: string;
        type: string;
        video_url?: string | null;
    };
    sets: Set[];
    previous: Set[] | null;
    best_weight?: number | null;
}

interface Workout {
    id: number;
    started_at: string;
    routine?: {
        name: string;
        focus: string;
    };
    exercises: WorkoutExercise[];
}

interface WeeklyDay {
    date: string;
    label: string;
    volume: number;
}

interface StreakData {
    current: number;
    days: { date: string; label: string; hasWorkout: boolean }[];
}

interface RoutineOption {
    id: number;
    name: string;
    focus: string;
    scheduled_date: string | null;
    exercises: {
        name: string;
        pivot?: {
            target_sets?: number;
            target_reps?: string;
            target_weight?: string;
        };
    }[];
}

interface ProgressionRow {
    workout_id: number;
    date: string;
    best_weight: number;
    best_1rm: number;
    volume: number;
    total_reps: number;
    completed_sets: number;
}

interface Props {
    exercises: any[];
    routines: RoutineOption[];
    activeWorkout: Workout | null;
    suggestedRoutine: any | null;
    weeklyVolumeByDay?: WeeklyDay[];
    weeklyVolumes?: number[];
    weeklyVolumeTotal?: number;
    streak?: StreakData;
}

type Translate = (
    key: TranslationKey,
    replacements?: Record<string, string | number>,
) => string;

const MUSCLE_GROUP_KEYS: Record<string, TranslationKey> = {
    Chest: 'fitness.gym.muscle.chest',
    Back: 'fitness.gym.muscle.back',
    Legs: 'fitness.gym.muscle.legs',
    Arms: 'fitness.gym.muscle.arms',
    Shoulders: 'fitness.gym.muscle.shoulders',
    Core: 'fitness.gym.muscle.core',
    'Full Body': 'fitness.gym.muscle.fullBody',
};

const EXERCISE_TYPE_KEYS: Record<string, TranslationKey> = {
    Compound: 'fitness.gym.exerciseType.compound',
    Isolation: 'fitness.gym.exerciseType.isolation',
    Machine: 'fitness.gym.exerciseType.machine',
    Bodyweight: 'fitness.gym.exerciseType.bodyweight',
    Cardio: 'fitness.gym.exerciseType.cardio',
};

const DAY_KEYS: Record<string, TranslationKey> = {
    Monday: 'fitness.routines.day.monday',
    Tuesday: 'fitness.routines.day.tuesday',
    Wednesday: 'fitness.routines.day.wednesday',
    Thursday: 'fitness.routines.day.thursday',
    Friday: 'fitness.routines.day.friday',
    Saturday: 'fitness.routines.day.saturday',
    Sunday: 'fitness.routines.day.sunday',
};

function trMuscle(value: string, t: Translate): string {
    const key = MUSCLE_GROUP_KEYS[value];
    return key ? t(key) : value;
}

function trType(value: string, t: Translate): string {
    const key = EXERCISE_TYPE_KEYS[value];
    return key ? t(key) : value;
}

function getPrBadge(previous: Set[] | null): number | null {
    if (!previous || previous.length === 0) return null;
    let best = 0;
    for (const s of previous) {
        const w = parseFloat(String(s.weight));
        if (!isNaN(w) && w > best) best = w;
    }
    return best > 0 ? best : null;
}

function formatShortDate(iso: string): string {
    return `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
}

function ProgressionSparkline({ rows }: { rows: ProgressionRow[] }) {
    const width = 320;
    const height = 96;
    const padX = 8;
    const padY = 14;
    const innerW = width - padX * 2;
    const innerH = height - padY * 2;

    const weights = rows.map((r) => r.best_weight);
    const maxW = Math.max(...weights);
    const minW = Math.min(...weights);
    const span = maxW - minW;
    const stepX = rows.length === 1 ? innerW / 2 : innerW / (rows.length - 1);

    const points = rows.map((r, i) => ({
        x: padX + i * stepX,
        y:
            span === 0
                ? padY + innerH / 2
                : padY + innerH - ((r.best_weight - minW) / span) * innerH,
    }));

    const polyline = points
        .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
        .join(' ');
    const area = `${padX},${height - padY} ${polyline} ${width - padX},${height - padY}`;
    const labelStep = Math.max(1, Math.ceil(rows.length / 5));

    const { t } = useTranslation();

    return (
        <svg
            viewBox={`0 0 ${width} ${height}`}
            className="h-auto w-full"
            role="img"
            aria-label={t('fitness.gym.sparklineAria')}
        >
            <polygon points={area} fill="var(--primary)" fillOpacity="0.08" />
            <polyline
                points={polyline}
                fill="none"
                stroke="var(--primary)"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
            />
            {points.map((p, i) => (
                <circle
                    key={`${rows[i].workout_id}-${i}`}
                    cx={p.x}
                    cy={p.y}
                    r="3"
                    fill="var(--primary)"
                />
            ))}
            {rows.map((r, i) =>
                i % labelStep === 0 ? (
                    <text
                        key={`${r.workout_id}-label`}
                        x={Math.min(Math.max(points[i].x, 24), width - 24)}
                        y={height - 4}
                        textAnchor="middle"
                        fontSize="8"
                        fill="var(--muted-foreground)"
                        fontFamily="ui-monospace, SFMono-Regular, monospace"
                    >
                        {formatShortDate(r.date)}
                    </text>
                ) : null,
            )}
        </svg>
    );
}

export default function GymRoutine({
    exercises: libraryExercises,
    routines,
    activeWorkout: initialActiveWorkout,
    suggestedRoutine,
    weeklyVolumeByDay,
    weeklyVolumes,
    streak,
}: Props) {
    const { t, locale } = useTranslation();
    const dateLocale = locale === 'en' ? 'en-US' : 'es-ES';
    const [activeWorkout, setActiveWorkout] = useState<Workout | null>(
        initialActiveWorkout,
    );
    const [searchQuery, setSearchQuery] = useState('');
    const [activeFilter, setActiveFilter] = useState('All');
    const [showNewExercise, setShowNewExercise] = useState(false);
    const [time, setTime] = useState('00:00:00');
    const { props: pageProps } = usePage();
    const [routinePickerOpen, setRoutinePickerOpen] = useState(false);
    const [conflictWorkout, setConflictWorkout] = useState<Workout | null>(
        null,
    );
    const [pendingRoutineId, setPendingRoutineId] = useState<number | null>(
        null,
    );
    const [conflictError, setConflictError] = useState('');
    const [expandedRoutineId, setExpandedRoutineId] = useState<number | null>(
        null,
    );
    const [progressionFor, setProgressionFor] = useState<{
        exerciseId: number;
        exerciseName: string;
        rows: ProgressionRow[];
        loading: boolean;
        error: string;
    } | null>(null);
    const setSaveTimers = useRef<Record<string, number>>({});

    const { data, setData, post, processing, errors, reset } = useForm({
        name: '',
        muscle_group: 'Chest',
        type: 'Compound',
    });

    useEffect(() => {
        setActiveWorkout(initialActiveWorkout);
    }, [initialActiveWorkout]);

    // Timer logic — NO TOCAR
    useEffect(() => {
        if (!activeWorkout?.started_at) {
            setTime('00:00:00');
            return;
        }

        const startTime = new Date(activeWorkout.started_at).getTime();

        const updateTimer = () => {
            const now = new Date().getTime();
            const diff = now - startTime;

            if (diff < 0) {
                setTime('00:00:00');
                return;
            }

            const h = Math.floor(diff / (1000 * 60 * 60));
            const m = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
            const s = Math.floor((diff % (1000 * 60)) / 1000);

            setTime(
                `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`,
            );
        };

        const interval = setInterval(updateTimer, 1000);
        updateTimer();

        return () => clearInterval(interval);
    }, [activeWorkout?.started_at]);

    useEffect(() => {
        const timers = setSaveTimers.current;

        return () => {
            Object.values(timers).forEach((timer) =>
                window.clearTimeout(timer),
            );
        };
    }, []);

    const categories = useMemo(() => {
        const base = ['Chest', 'Back', 'Legs', 'Arms', 'Shoulders'];
        const dynamic = Array.from(
            new Set(
                libraryExercises
                    .map((e: any) => e.muscle_group)
                    .filter(Boolean) as string[],
            ),
        );
        const merged = Array.from(new Set([...base, ...dynamic]));
        return ['All', ...merged];
    }, [libraryExercises]);

    const filteredExercises = useMemo(() => {
        const q = searchQuery.toLowerCase().trim();
        return libraryExercises.filter(
            (ex: any) =>
                (activeFilter === 'All' || ex.muscle_group === activeFilter) &&
                (ex.name.toLowerCase().includes(q) ||
                    ex.muscle_group.toLowerCase().includes(q)),
        );
    }, [libraryExercises, activeFilter, searchQuery]);

    const handleCreateExercise = (e: React.FormEvent) => {
        e.preventDefault();
        post('/gym/exercises', {
            preserveScroll: true,
            onSuccess: () => {
                reset();
                setShowNewExercise(false);
            },
        });
    };

    const handleFinishWorkout = () => {
        if (!activeWorkout) return;

        router.patch(
            `/gym/workouts/${activeWorkout.id}`,
            {
                ended_at: new Date().toISOString(),
            },
            {
                onSuccess: () => {
                    setActiveWorkout(null);
                },
            },
        );
    };

    const handleLogSet = (
        workoutExerciseId: number,
        setNumber: number,
        data: Partial<Set>,
    ) => {
        router.post(
            `/gym/workout-exercises/${workoutExerciseId}/sets`,
            {
                set_number: setNumber,
                ...data,
            },
            {
                preserveScroll: true,
                onSuccess: (page) => {
                    const updatedWorkout = (page.props as any).activeWorkout;
                    if (updatedWorkout) setActiveWorkout(updatedWorkout);
                },
            },
        );
    };

    const handleRemoveExercise = (workoutExerciseId: number) => {
        if (confirm(t('fitness.gym.confirmDeleteExercise'))) {
            router.delete(`/gym/workout-exercises/${workoutExerciseId}`, {
                preserveScroll: true,
                onSuccess: (page) => {
                    const updatedWorkout = (page.props as any).activeWorkout;
                    if (updatedWorkout) setActiveWorkout(updatedWorkout);
                },
            });
        }
    };

    const handleRemoveSet = (setId: number) => {
        if (confirm(t('fitness.gym.confirmDeleteSet'))) {
            router.delete(`/gym/workout-sets/${setId}`, {
                preserveScroll: true,
                onSuccess: (page) => {
                    const updatedWorkout = (page.props as any).activeWorkout;
                    if (updatedWorkout) setActiveWorkout(updatedWorkout);
                },
            });
        }
    };

    const scheduleSetSave = (
        workoutExerciseId: number,
        setNumber: number,
        row: HTMLElement | null,
    ): void => {
        if (!row) {
            return;
        }

        const key = `${workoutExerciseId}:${setNumber}`;
        const pending = setSaveTimers.current[key];

        if (pending) {
            window.clearTimeout(pending);
        }

        setSaveTimers.current[key] = window.setTimeout(() => {
            delete setSaveTimers.current[key];

            const read = (field: string): string =>
                row.querySelector<HTMLInputElement>(
                    `[data-set-field="${field}"]`,
                )?.value ?? '';

            const weight = read('weight');
            const reps = read('reps');
            const rpe = read('rpe');
            const current = activeWorkout?.exercises
                .find((exercise) => exercise.id === workoutExerciseId)
                ?.sets.find((entry) => entry.set_number === setNumber);
            const sameNumber = (saved: unknown, input: string): boolean => {
                const savedText =
                    saved === null || saved === undefined ? '' : String(saved);

                if (savedText === '' && input === '') {
                    return true;
                }

                const savedNumber = Number(savedText);
                const inputNumber = Number(input);

                return (
                    Number.isFinite(savedNumber) &&
                    Number.isFinite(inputNumber) &&
                    savedNumber === inputNumber
                );
            };

            if (
                current &&
                sameNumber(current.weight, weight) &&
                sameNumber(current.reps, reps) &&
                sameNumber(current.rpe, rpe)
            ) {
                return;
            }

            handleLogSet(workoutExerciseId, setNumber, { weight, reps, rpe });
        }, 250);
    };

    const handleAddExercise = (exerciseId: number) => {
        if (!activeWorkout) {
            router.post(
                '/gym/workouts',
                {
                    started_at: new Date().toISOString(),
                },
                {
                    onSuccess: (page) => {
                        const newWorkout = (page.props as any).activeWorkout;
                        if (newWorkout) {
                            router.post(
                                `/gym/workouts/${newWorkout.id}/exercises`,
                                { exercise_id: exerciseId },
                            );
                        }
                    },
                },
            );
            return;
        }

        router.post(
            `/gym/workouts/${activeWorkout.id}/exercises`,
            {
                exercise_id: exerciseId,
            },
            {
                preserveScroll: true,
            },
        );
    };

    const startRoutine = (routineId: number) => {
        router.post(
            '/gym/workouts',
            { routine_id: routineId },
            {
                onSuccess: () => {
                    setRoutinePickerOpen(false);
                    setConflictError('');
                    router.visit('/fitness/gym', { preserveScroll: false });
                },
                onError: (visitErrors) => {
                    const conflict = Boolean(
                        visitErrors?.workout ||
                        (
                            pageProps.errors as
                                Record<string, unknown> | undefined
                        )?.workout,
                    );

                    if (conflict) {
                        setPendingRoutineId(routineId);
                        void resolveActiveWorkout();
                    } else {
                        setPendingRoutineId(null);
                        setConflictError('');
                    }
                },
            },
        );
    };

    const resolveActiveWorkout = async () => {
        setConflictError('');

        try {
            const res = await fetch('/gym/workouts', {
                headers: { Accept: 'application/json' },
            });
            if (!res.ok) {
                throw new Error('Request failed');
            }

            const workouts = (await res.json()) as Record<string, unknown>[];
            const active = Array.isArray(workouts)
                ? workouts.find((w) => w.ended_at === null)
                : undefined;

            if (active) {
                setConflictWorkout(active as unknown as Workout);
                return;
            }

            // Hay conflicto pero no se localizó la sesión activa: feedback con reintento.
            setConflictWorkout(null);
            setConflictError(
                typeof pageProps.errors?.workout === 'string' &&
                    pageProps.errors.workout
                    ? pageProps.errors.workout
                    : t('fitness.gym.conflictLoadError'),
            );
        } catch {
            setConflictWorkout(null);
            setConflictError(
                typeof pageProps.errors?.workout === 'string' &&
                    pageProps.errors.workout
                    ? pageProps.errors.workout
                    : t('fitness.gym.conflictQueryError'),
            );
        }
    };

    const handleContinueActive = () => {
        setConflictWorkout(null);
        setPendingRoutineId(null);
        setConflictError('');
        router.visit('/fitness/gym');
    };

    const handleFinishAndStartRoutine = () => {
        if (!conflictWorkout) return;

        const workoutId = conflictWorkout.id;
        const routineId = pendingRoutineId;

        router.patch(
            `/gym/workouts/${workoutId}`,
            {
                ended_at: new Date().toISOString(),
            },
            {
                onSuccess: () => {
                    if (routineId === null) {
                        setConflictWorkout(null);
                        return;
                    }

                    router.post(
                        '/gym/workouts',
                        { routine_id: routineId },
                        {
                            onSuccess: () => {
                                setConflictWorkout(null);
                                setPendingRoutineId(null);
                                setRoutinePickerOpen(false);
                                router.visit('/fitness/gym');
                            },
                            onError: () => {
                                setConflictWorkout(null);
                                setPendingRoutineId(null);
                                setConflictError('');
                            },
                        },
                    );
                },
            },
        );
    };

    const loadProgression = async (
        exerciseId: number,
        exerciseName: string,
    ) => {
        setProgressionFor({
            exerciseId,
            exerciseName,
            rows: [],
            loading: true,
            error: '',
        });

        try {
            const res = await fetch(
                `/gym/exercises/${exerciseId}/progression`,
                {
                    headers: { Accept: 'application/json' },
                },
            );
            if (!res.ok) {
                throw new Error('Progression request failed');
            }

            const rows = (await res.json()) as ProgressionRow[];
            setProgressionFor((prev) =>
                prev && prev.exerciseId === exerciseId
                    ? { ...prev, rows, loading: false }
                    : prev,
            );
        } catch {
            setProgressionFor((prev) =>
                prev && prev.exerciseId === exerciseId
                    ? {
                          ...prev,
                          loading: false,
                          error: t('fitness.gym.progressionError'),
                      }
                    : prev,
            );
        }
    };

    const openProgression = (exerciseId: number, exerciseName: string) => {
        void loadProgression(exerciseId, exerciseName);
    };

    const retryProgression = () => {
        if (!progressionFor) return;
        void loadProgression(
            progressionFor.exerciseId,
            progressionFor.exerciseName,
        );
    };

    const currentRoutineName =
        activeWorkout?.routine?.name || t('fitness.gym.quickSession');
    const currentFocus =
        activeWorkout?.routine?.focus || t('fitness.gym.customTraining');
    const today = new Date().toLocaleDateString(dateLocale, {
        weekday: 'long',
        month: 'short',
        day: 'numeric',
    });

    return (
        <>
            <Head title={t('fitness.gym.metaTitle')} />

            <div className="relative flex h-full flex-col overflow-hidden">
                {/* Top Action Bar */}
                <header className="sticky top-0 z-20 hidden items-center justify-between border-b border-border bg-background px-8 py-5 lg:flex">
                    <div className="flex flex-col">
                        <h2 className="text-2xl font-bold">
                            {t('fitness.gym.topTitle')}
                        </h2>
                        <p className="text-sm text-muted-foreground">
                            {t('fitness.gym.topSubtitle')}
                        </p>
                    </div>
                    <div className="flex items-center gap-4">
                        <ModuleAiButton module="gym" />
                        <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/50 px-3 py-1.5 text-muted-foreground">
                            <span className="material-symbols-outlined text-lg">
                                timer
                            </span>
                            <span className="font-mono text-sm font-medium">
                                {time}
                            </span>
                        </div>
                        <Button
                            variant="outline"
                            onClick={() => setRoutinePickerOpen(true)}
                            className="border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
                        >
                            <span className="material-symbols-outlined text-lg">
                                edit_calendar
                            </span>
                            {t('fitness.gym.routine')}
                        </Button>
                        <Button
                            variant="outline"
                            onClick={() => router.get('/fitness/history')}
                            className="border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
                        >
                            <span className="material-symbols-outlined text-lg">
                                history
                            </span>
                            {t('fitness.gym.history')}
                        </Button>
                        <button
                            onClick={handleFinishWorkout}
                            disabled={!activeWorkout}
                            className={`hover:bg-primary-hover glow-primary flex items-center gap-2 rounded-lg bg-primary px-6 py-2.5 font-bold text-primary-foreground transition-all hover:scale-105 active:scale-95 ${!activeWorkout ? 'cursor-not-allowed opacity-50' : ''}`}
                        >
                            <span className="material-symbols-outlined font-bold">
                                check_circle
                            </span>
                            {t('fitness.gym.finishWorkout')}
                        </button>
                    </div>
                </header>

                <div className="flex flex-1 overflow-hidden">
                    {/* Scrollable Workout Area */}
                    <div className="custom-scrollbar h-full flex-1 space-y-8 overflow-y-auto p-4 md:p-6 lg:p-8">
                        {/* Routine Info */}
                        <div className="flex animate-in flex-col flex-wrap justify-between gap-4 duration-300 fade-in slide-in-from-top-4 md:flex-row md:items-end">
                            <div>
                                <div className="mb-2 flex flex-wrap items-center gap-3">
                                    <h1 className="text-2xl leading-tight font-black tracking-tight text-foreground md:text-4xl">
                                        {today}{' '}
                                        <span className="text-primary italic">
                                            •
                                        </span>{' '}
                                        {currentRoutineName}
                                    </h1>
                                    <button
                                        onClick={() =>
                                            router.get('/fitness/routines')
                                        }
                                        className="group flex items-center gap-1 text-muted-foreground transition-colors hover:text-primary"
                                        title={t('fitness.gym.setRoutine')}
                                    >
                                        <span className="material-symbols-outlined">
                                            edit_calendar
                                        </span>
                                        <span className="text-[10px] font-black tracking-widest uppercase opacity-0 transition-opacity group-hover:opacity-100">
                                            {t('fitness.gym.setRoutine')}
                                        </span>
                                    </button>
                                </div>
                                <p className="text-lg font-medium text-muted-foreground">
                                    {t('fitness.gym.focusLabel', {
                                        focus: currentFocus,
                                    })}
                                </p>
                            </div>
                            <div className="flex gap-3">
                                <div className="group relative w-full md:w-96">
                                    <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-muted-foreground">
                                        <span className="material-symbols-outlined">
                                            search
                                        </span>
                                    </div>
                                    <input
                                        className="block w-full rounded-xl border-2 border-transparent bg-muted p-3 pl-10 text-sm text-foreground transition-all outline-none placeholder:text-muted-foreground focus:border-primary focus:ring-0"
                                        placeholder={t(
                                            'fitness.gym.searchPlaceholder',
                                        )}
                                        type="text"
                                        value={searchQuery}
                                        onChange={(e) =>
                                            setSearchQuery(e.target.value)
                                        }
                                    />
                                    <div className="absolute top-2.5 right-3 hidden rounded border border-border bg-background px-1.5 py-0.5 text-[10px] font-bold text-muted-foreground group-focus-within:block">
                                        ⌘K
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Streaks: 7 dots FASE 4 */}
                        {streak && streak.days.length > 0 && (
                            <div className="flex max-w-5xl flex-wrap items-center gap-3 rounded-xl border border-border bg-card px-4 py-3">
                                <span className="inline-flex items-center gap-1.5 text-[11px] font-black tracking-widest text-primary uppercase">
                                    <span className="material-symbols-outlined fill-1 text-sm">
                                        local_fire_department
                                    </span>
                                    {t('fitness.gym.streak', {
                                        count: streak.current,
                                    })}
                                </span>
                                <span className="hidden h-4 w-px bg-muted sm:block" />
                                <div className="flex items-center gap-1.5">
                                    {streak.days.map((d) => (
                                        <div
                                            key={d.date}
                                            className="flex flex-col items-center gap-1"
                                        >
                                            <div
                                                className={`flex h-7 w-7 items-center justify-center rounded-full border text-[9px] font-black transition ${d.hasWorkout ? 'glow-primary-lg border-primary bg-primary text-primary-foreground' : 'border-border bg-background text-muted-foreground'}`}
                                                title={`${t('fitness.gym.streakTitle', { label: d.label, date: d.date })}${d.hasWorkout ? t('fitness.gym.trainedSuffix') : ''}`}
                                            >
                                                {d.hasWorkout ? (
                                                    <span className="material-symbols-outlined text-[14px] font-bold">
                                                        check
                                                    </span>
                                                ) : (
                                                    <span className="h-1.5 w-1.5 rounded-full bg-muted" />
                                                )}
                                            </div>
                                            <span
                                                className={`text-[9px] font-black uppercase ${d.hasWorkout ? 'text-primary' : 'text-muted-foreground'}`}
                                            >
                                                {d.label.slice(0, 2)}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                                <span className="ml-auto hidden text-[10px] font-bold text-muted-foreground sm:inline">
                                    {t('fitness.gym.streakHint')}
                                </span>
                            </div>
                        )}

                        {/* Exercise List */}
                        <div className="max-w-5xl animate-in space-y-6 duration-300 fade-in slide-in-from-bottom-8">
                            {activeWorkout?.exercises.map((workoutExercise) => {
                                const pr =
                                    workoutExercise.best_weight ??
                                    getPrBadge(workoutExercise.previous);
                                return (
                                    <div
                                        key={workoutExercise.id}
                                        className="group overflow-hidden rounded-2xl border border-border bg-card shadow-lg transition-all hover:border-border"
                                    >
                                        {/* Card Header */}
                                        <div className="flex flex-col justify-between gap-4 border-b border-border bg-foreground/5 p-4 sm:flex-row sm:items-center">
                                            <div className="flex items-center gap-4">
                                                <div className="flex size-12 items-center justify-center rounded-xl border border-border bg-muted text-primary">
                                                    <span className="material-symbols-outlined">
                                                        fitness_center
                                                    </span>
                                                </div>
                                                <div>
                                                    <h3 className="flex flex-wrap items-center gap-2 text-lg font-bold text-foreground">
                                                        {
                                                            workoutExercise
                                                                .exercise.name
                                                        }
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                openProgression(
                                                                    workoutExercise
                                                                        .exercise
                                                                        .id,
                                                                    workoutExercise
                                                                        .exercise
                                                                        .name,
                                                                )
                                                            }
                                                            title={t(
                                                                'fitness.gym.viewProgression',
                                                            )}
                                                            className="material-symbols-outlined text-sm text-muted-foreground transition-colors hover:text-primary"
                                                        >
                                                            history
                                                        </button>
                                                        {pr !== null && (
                                                            <span
                                                                className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/15 px-2.5 py-0.5 text-[11px] font-black tracking-widest text-primary uppercase"
                                                                title={t(
                                                                    'fitness.gym.prHistorical',
                                                                    {
                                                                        weightkg: `${pr}kg`,
                                                                    },
                                                                )}
                                                            >
                                                                <span className="material-symbols-outlined text-xs">
                                                                    emoji_events
                                                                </span>
                                                                {t(
                                                                    'fitness.gym.prBadge',
                                                                    {
                                                                        weightkg: `${pr}kg`,
                                                                    },
                                                                )}
                                                            </span>
                                                        )}
                                                    </h3>
                                                    <div className="flex items-center gap-3 text-sm">
                                                        <span className="font-medium text-muted-foreground">
                                                            {trMuscle(
                                                                workoutExercise
                                                                    .exercise
                                                                    .muscle_group,
                                                                t,
                                                            )}{' '}
                                                            •{' '}
                                                            {trType(
                                                                workoutExercise
                                                                    .exercise
                                                                    .type,
                                                                t,
                                                            )}
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <button
                                                    onClick={() =>
                                                        workoutExercise.exercise
                                                            .video_url &&
                                                        window.open(
                                                            workoutExercise
                                                                .exercise
                                                                .video_url,
                                                            '_blank',
                                                            'noopener',
                                                        )
                                                    }
                                                    disabled={
                                                        !workoutExercise
                                                            .exercise.video_url
                                                    }
                                                    title={
                                                        workoutExercise.exercise
                                                            .video_url
                                                            ? t(
                                                                  'fitness.gym.watchVideo',
                                                              )
                                                            : t(
                                                                  'fitness.gym.noVideo',
                                                              )
                                                    }
                                                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg p-2 text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
                                                >
                                                    <span className="material-symbols-outlined">
                                                        videocam
                                                    </span>
                                                </button>
                                                <button
                                                    onClick={() =>
                                                        handleRemoveExercise(
                                                            workoutExercise.id,
                                                        )
                                                    }
                                                    title={t(
                                                        'fitness.gym.deleteExercise',
                                                    )}
                                                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg p-2 text-muted-foreground transition-colors hover:bg-red-400/10 hover:text-red-400"
                                                >
                                                    <span className="material-symbols-outlined">
                                                        delete
                                                    </span>
                                                </button>
                                            </div>
                                        </div>

                                        {/* Card Body (Sets) */}
                                        <div className="p-4">
                                            <div className="mb-2 grid grid-cols-[28px_1fr_44px_44px] gap-2 px-2 text-[10px] font-black tracking-widest text-muted-foreground uppercase md:grid-cols-[30px_1fr_1fr_1fr_1fr_40px_40px] md:gap-4">
                                                <div className="text-center">
                                                    {t('fitness.gym.col.set')}
                                                </div>
                                                <div className="hidden md:block">
                                                    {t(
                                                        'fitness.gym.col.previous',
                                                    )}
                                                </div>
                                                <div className="md:hidden">
                                                    {t(
                                                        'fitness.gym.col.kgRepsRpe',
                                                    )}
                                                </div>
                                                <div className="hidden md:block">
                                                    {t('fitness.gym.col.kg')}
                                                </div>
                                                <div className="hidden md:block">
                                                    {t('fitness.gym.col.reps')}
                                                </div>
                                                <div className="hidden md:block">
                                                    {t('fitness.gym.col.rpe')}
                                                </div>
                                                <div className="text-center">
                                                    <span className="material-symbols-outlined text-sm">
                                                        check
                                                    </span>
                                                </div>
                                                <div className="text-center">
                                                    <span className="material-symbols-outlined text-sm">
                                                        delete
                                                    </span>
                                                </div>
                                            </div>

                                            {/* Set Rows */}
                                            <div className="space-y-2">
                                                {workoutExercise.sets.map(
                                                    (set, setIndex) => (
                                                        <div
                                                            key={set.id}
                                                            data-set-row
                                                            className={`grid grid-cols-[28px_1fr_44px_44px] items-center gap-2 rounded-xl border p-2 transition-all md:grid-cols-[30px_1fr_1fr_1fr_1fr_40px_40px] md:gap-4 ${
                                                                set.completed
                                                                    ? 'border-primary/20 bg-primary/5'
                                                                    : 'border-transparent hover:bg-foreground/5'
                                                            }`}
                                                        >
                                                            <div
                                                                className={`flex min-h-[44px] flex-col items-center justify-center font-black ${set.completed ? 'text-primary' : 'text-foreground'}`}
                                                            >
                                                                <span>
                                                                    {
                                                                        set.set_number
                                                                    }
                                                                </span>
                                                                {set.is_pr && (
                                                                    <span
                                                                        className="material-symbols-outlined text-[12px] text-primary"
                                                                        title={t(
                                                                            'fitness.gym.newPr',
                                                                        )}
                                                                    >
                                                                        emoji_events
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <div className="hidden text-[10px] font-bold text-muted-foreground md:block">
                                                                {workoutExercise.previous?.find(
                                                                    (ps) =>
                                                                        ps.set_number ===
                                                                        set.set_number,
                                                                )
                                                                    ? `${workoutExercise.previous.find((ps) => ps.set_number === set.set_number)?.weight}kg x ${workoutExercise.previous.find((ps) => ps.set_number === set.set_number)?.reps}`
                                                                    : '-'}
                                                            </div>
                                                            <div className="grid grid-cols-3 gap-2 md:contents">
                                                                <input
                                                                    className="h-11 w-full rounded-lg border-none bg-muted py-1.5 text-center text-base font-bold text-foreground focus:ring-2 focus:ring-primary"
                                                                    placeholder="-"
                                                                    type="text"
                                                                    inputMode="decimal"
                                                                    data-set-field="weight"
                                                                    aria-label={t(
                                                                        'fitness.gym.weightAria',
                                                                        {
                                                                            number: set.set_number,
                                                                        },
                                                                    )}
                                                                    defaultValue={
                                                                        set.weight ||
                                                                        ''
                                                                    }
                                                                    onBlur={(
                                                                        e,
                                                                    ) =>
                                                                        scheduleSetSave(
                                                                            workoutExercise.id,
                                                                            set.set_number,
                                                                            e.currentTarget.closest<HTMLElement>(
                                                                                '[data-set-row]',
                                                                            ),
                                                                        )
                                                                    }
                                                                />
                                                                <input
                                                                    className="h-11 w-full rounded-lg border-none bg-muted py-1.5 text-center text-base font-bold text-foreground focus:ring-2 focus:ring-primary"
                                                                    placeholder="-"
                                                                    type="text"
                                                                    inputMode="numeric"
                                                                    data-set-field="reps"
                                                                    aria-label={t(
                                                                        'fitness.gym.repsAria',
                                                                        {
                                                                            number: set.set_number,
                                                                        },
                                                                    )}
                                                                    defaultValue={
                                                                        set.reps ||
                                                                        ''
                                                                    }
                                                                    onBlur={(
                                                                        e,
                                                                    ) =>
                                                                        scheduleSetSave(
                                                                            workoutExercise.id,
                                                                            set.set_number,
                                                                            e.currentTarget.closest<HTMLElement>(
                                                                                '[data-set-row]',
                                                                            ),
                                                                        )
                                                                    }
                                                                />
                                                                <input
                                                                    className="h-11 w-full rounded-lg border-none bg-muted py-1.5 text-center text-base font-bold text-foreground focus:ring-2 focus:ring-primary"
                                                                    placeholder="-"
                                                                    type="text"
                                                                    inputMode="decimal"
                                                                    data-set-field="rpe"
                                                                    aria-label={t(
                                                                        'fitness.gym.rpeAria',
                                                                        {
                                                                            number: set.set_number,
                                                                        },
                                                                    )}
                                                                    defaultValue={
                                                                        set.rpe ||
                                                                        ''
                                                                    }
                                                                    onBlur={(
                                                                        e,
                                                                    ) =>
                                                                        scheduleSetSave(
                                                                            workoutExercise.id,
                                                                            set.set_number,
                                                                            e.currentTarget.closest<HTMLElement>(
                                                                                '[data-set-row]',
                                                                            ),
                                                                        )
                                                                    }
                                                                />
                                                            </div>
                                                            <button
                                                                onClick={() =>
                                                                    handleLogSet(
                                                                        workoutExercise.id,
                                                                        set.set_number,
                                                                        {
                                                                            completed:
                                                                                !set.completed,
                                                                        },
                                                                    )
                                                                }
                                                                aria-label={
                                                                    set.completed
                                                                        ? t(
                                                                              'fitness.gym.unmarkSet',
                                                                              {
                                                                                  number: set.set_number,
                                                                              },
                                                                          )
                                                                        : t(
                                                                              'fitness.gym.completeSet',
                                                                              {
                                                                                  number: set.set_number,
                                                                              },
                                                                          )
                                                                }
                                                                className={`flex h-11 w-11 items-center justify-center rounded-lg transition-all ${
                                                                    set.completed
                                                                        ? 'bg-primary text-primary-foreground'
                                                                        : 'bg-muted text-muted-foreground hover:bg-primary hover:text-primary-foreground'
                                                                }`}
                                                            >
                                                                <span className="material-symbols-outlined text-lg font-black">
                                                                    check
                                                                </span>
                                                            </button>
                                                            <button
                                                                onClick={() =>
                                                                    handleRemoveSet(
                                                                        set.id,
                                                                    )
                                                                }
                                                                title={t(
                                                                    'fitness.gym.deleteSet',
                                                                )}
                                                                aria-label={t(
                                                                    'fitness.gym.deleteSetAria',
                                                                    {
                                                                        number: set.set_number,
                                                                    },
                                                                )}
                                                                className="flex h-11 w-11 items-center justify-center rounded-lg bg-muted text-muted-foreground transition-all hover:bg-red-400/10 hover:text-red-400"
                                                            >
                                                                <span className="material-symbols-outlined text-lg">
                                                                    delete
                                                                </span>
                                                            </button>
                                                        </div>
                                                    ),
                                                )}
                                            </div>

                                            <button
                                                onClick={() =>
                                                    handleLogSet(
                                                        workoutExercise.id,
                                                        (workoutExercise.sets
                                                            .length || 0) + 1,
                                                        {},
                                                    )
                                                }
                                                className="mt-4 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border py-3 text-xs font-black tracking-widest text-muted-foreground uppercase transition-all hover:border-primary hover:bg-primary/5 hover:text-primary"
                                            >
                                                <span className="material-symbols-outlined text-lg">
                                                    add
                                                </span>{' '}
                                                {t('fitness.gym.addSet')}
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}

                            {!activeWorkout &&
                                (suggestedRoutine ? (
                                    <div
                                        className="group flex cursor-pointer flex-col items-center justify-center gap-4 rounded-2xl border-2 border-dashed border-border bg-card/50 p-10 text-center transition-all hover:border-primary/50"
                                        onClick={() => {
                                            router.post(
                                                '/gym/workouts',
                                                {
                                                    routine_id:
                                                        suggestedRoutine.id,
                                                    started_at:
                                                        new Date().toISOString(),
                                                },
                                                {
                                                    onSuccess: () => {
                                                        router.visit(
                                                            window.location
                                                                .pathname,
                                                            {
                                                                preserveScroll: false,
                                                            },
                                                        );
                                                    },
                                                },
                                            );
                                        }}
                                    >
                                        <div className="flex size-16 items-center justify-center rounded-full bg-muted text-muted-foreground shadow-lg transition-all group-hover:scale-110 group-hover:bg-primary group-hover:text-primary-foreground">
                                            <span className="material-symbols-outlined text-3xl font-bold">
                                                play_arrow
                                            </span>
                                        </div>
                                        <div>
                                            <h3 className="text-xl font-black text-foreground">
                                                {t(
                                                    'fitness.gym.startSuggested',
                                                    {
                                                        name: suggestedRoutine.name,
                                                    },
                                                )}
                                            </h3>
                                            <p className="font-medium text-muted-foreground">
                                                {t('fitness.gym.suggestedDesc')}
                                            </p>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="grid gap-4 sm:grid-cols-2">
                                        <div
                                            onClick={() =>
                                                setRoutinePickerOpen(true)
                                            }
                                            className="group glow-primary-lg flex cursor-pointer flex-col items-center justify-center gap-4 rounded-2xl border-2 border-primary/40 bg-card p-10 text-center transition-all hover:border-primary"
                                        >
                                            <div className="flex size-16 items-center justify-center rounded-full bg-primary/15 text-primary shadow-lg transition-all group-hover:scale-110 group-hover:bg-primary group-hover:text-primary-foreground">
                                                <span className="material-symbols-outlined text-3xl font-bold">
                                                    edit_calendar
                                                </span>
                                            </div>
                                            <div>
                                                <h3 className="text-xl font-black text-foreground">
                                                    {t(
                                                        'fitness.gym.chooseRoutine',
                                                    )}
                                                </h3>
                                                <p className="font-medium text-muted-foreground">
                                                    {t(
                                                        'fitness.gym.chooseRoutineDesc',
                                                    )}
                                                </p>
                                            </div>
                                        </div>
                                        <div
                                            onClick={() =>
                                                router.post('/gym/workouts')
                                            }
                                            className="group flex cursor-pointer flex-col items-center justify-center gap-4 rounded-2xl border-2 border-dashed border-border bg-card/50 p-10 text-center transition-all hover:border-primary/50"
                                        >
                                            <div className="flex size-16 items-center justify-center rounded-full bg-muted text-muted-foreground shadow-lg transition-all group-hover:scale-110 group-hover:bg-primary group-hover:text-primary-foreground">
                                                <span className="material-symbols-outlined text-3xl font-bold">
                                                    play_arrow
                                                </span>
                                            </div>
                                            <div>
                                                <h3 className="text-xl font-black text-foreground">
                                                    {t(
                                                        'fitness.gym.quickSession',
                                                    )}
                                                </h3>
                                                <p className="font-medium text-muted-foreground">
                                                    {t(
                                                        'fitness.gym.quickSessionDesc',
                                                    )}
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                ))}

                            {activeWorkout &&
                                activeWorkout.exercises.length === 0 && (
                                    <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border-2 border-dashed border-border bg-card/50 p-10 text-center">
                                        <div className="flex size-16 items-center justify-center rounded-full bg-muted text-muted-foreground">
                                            <span className="material-symbols-outlined text-3xl font-bold">
                                                fitness_center
                                            </span>
                                        </div>
                                        <div>
                                            <h3 className="text-xl font-black text-foreground">
                                                {t('fitness.gym.emptyWorkout')}
                                            </h3>
                                            <p className="font-medium text-muted-foreground">
                                                {t(
                                                    'fitness.gym.emptyWorkoutDesc',
                                                )}
                                            </p>
                                        </div>
                                    </div>
                                )}
                        </div>

                        {/* Footer Summary Widget */}
                        <div className="mt-12 flex flex-col items-center justify-between gap-6 border-t border-border pt-8 pb-12 lg:flex-row">
                            <p className="text-xs font-bold tracking-widest text-muted-foreground uppercase">
                                {t('fitness.gym.footer')}
                            </p>
                            <div className="flex gap-10">
                                <div className="flex flex-col items-end">
                                    <span className="mb-1 text-[10px] font-black tracking-[0.2em] text-primary uppercase">
                                        {t('fitness.gym.totalVolume')}
                                    </span>
                                    <span className="text-3xl leading-none font-black text-foreground">
                                        {activeWorkout?.exercises
                                            .reduce(
                                                (acc, ex) =>
                                                    acc +
                                                    ex.sets.reduce(
                                                        (sAcc, s) =>
                                                            sAcc +
                                                            (parseFloat(
                                                                s.weight,
                                                            ) *
                                                                parseInt(
                                                                    s.reps,
                                                                ) || 0),
                                                        0,
                                                    ),
                                                0,
                                            )
                                            .toLocaleString()}
                                        <span className="text-sm font-medium text-muted-foreground">
                                            kg
                                        </span>
                                    </span>
                                </div>
                                <div className="flex flex-col items-end">
                                    <span className="mb-1 text-[10px] font-black tracking-[0.2em] text-primary uppercase">
                                        {t('fitness.gym.completedSets')}
                                    </span>
                                    <span className="text-3xl leading-none font-black text-foreground">
                                        {activeWorkout?.exercises.reduce(
                                            (acc, ex) =>
                                                acc +
                                                ex.sets.filter(
                                                    (s) => s.completed,
                                                ).length,
                                            0,
                                        )}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Right Sidebar (Quick Library) - Desktop Only */}
                    <aside className="hidden h-full max-h-[calc(100dvh-8rem)] w-80 animate-in flex-col overflow-hidden border-l border-border bg-background duration-300 slide-in-from-right-8 xl:flex">
                        <div className="border-b border-border p-6">
                            <div className="mb-1 flex items-center justify-between">
                                <h3 className="text-sm font-black tracking-widest text-foreground uppercase">
                                    {t('fitness.gym.quickLibrary')}
                                </h3>
                                <button
                                    onClick={() => setShowNewExercise(true)}
                                    className="inline-flex items-center gap-1 rounded-full bg-primary px-3 py-1 text-[11px] font-black tracking-widest text-primary-foreground uppercase transition hover:bg-primary/90"
                                >
                                    <span className="material-symbols-outlined text-sm">
                                        add
                                    </span>
                                    {t('fitness.gym.newExercise')}
                                </button>
                            </div>
                            <p className="text-xs font-medium text-muted-foreground">
                                {t('fitness.gym.tapToAdd')}
                            </p>
                        </div>

                        {/* Categories */}
                        <div className="no-scrollbar flex gap-2 overflow-x-auto border-b border-border/50 p-4">
                            {categories.map((cat) => (
                                <button
                                    key={cat}
                                    onClick={() => setActiveFilter(cat)}
                                    className={`rounded-full px-4 py-1.5 text-[10px] font-black tracking-wider whitespace-nowrap uppercase transition-all ${activeFilter === cat ? 'bg-primary text-primary-foreground shadow' : 'bg-muted text-muted-foreground hover:bg-secondary hover:text-foreground'}`}
                                >
                                    {cat === 'All'
                                        ? t('fitness.gym.all')
                                        : trMuscle(cat, t)}
                                </button>
                            ))}
                        </div>

                        <div className="custom-scrollbar min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
                            {filteredExercises.length === 0 ? (
                                <div className="flex flex-col items-center justify-center py-10 text-center">
                                    <span className="material-symbols-outlined mb-2 text-4xl text-muted-foreground/30">
                                        search_off
                                    </span>
                                    <p className="text-sm font-bold text-muted-foreground">
                                        {t('fitness.gym.noResults')}
                                    </p>
                                    <p className="mt-1 text-xs text-muted-foreground/70">
                                        {t('fitness.gym.noResultsHint')}
                                    </p>
                                </div>
                            ) : (
                                filteredExercises.map((libEx: any) => (
                                    <div
                                        key={libEx.id}
                                        onClick={() =>
                                            handleAddExercise(libEx.id)
                                        }
                                        className="group flex cursor-pointer items-center gap-3 rounded-xl border border-transparent bg-foreground/5 p-3 transition-all hover:border-border hover:bg-foreground/10"
                                    >
                                        <div className="flex size-11 shrink-0 items-center justify-center rounded-lg border border-border bg-background">
                                            <span className="material-symbols-outlined text-muted-foreground transition-colors group-hover:text-primary">
                                                fitness_center
                                            </span>
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <h4 className="truncate text-sm font-bold text-foreground">
                                                {libEx.name}
                                            </h4>
                                            <p className="truncate text-[10px] font-black tracking-tight text-muted-foreground uppercase">
                                                {trMuscle(
                                                    libEx.muscle_group,
                                                    t,
                                                )}{' '}
                                                • {trType(libEx.type, t)}
                                            </p>
                                        </div>
                                        <button className="text-primary opacity-30 transition-opacity group-hover:opacity-100">
                                            <span className="material-symbols-outlined text-2xl font-bold">
                                                add_circle
                                            </span>
                                        </button>
                                    </div>
                                ))
                            )}
                        </div>
                    </aside>
                </div>

                {/* Floating Mobile Finish Button */}
                <div className="fixed right-6 bottom-8 z-30 lg:hidden">
                    <button
                        onClick={handleFinishWorkout}
                        disabled={!activeWorkout}
                        className="hover:bg-primary-hover glow-primary-lg flex size-16 animate-bounce items-center justify-center rounded-full bg-primary text-primary-foreground transition-all active:scale-90 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        <span className="material-symbols-outlined text-3xl font-black">
                            check
                        </span>
                    </button>
                </div>
            </div>

            {/* Nuevo Ejercicio Dialog */}
            <Dialog open={showNewExercise} onOpenChange={setShowNewExercise}>
                <DialogContent className="border-border bg-card text-foreground sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-foreground">
                            <span className="material-symbols-outlined text-primary">
                                add_circle
                            </span>
                            {t('fitness.gym.newExerciseTitle')}
                        </DialogTitle>
                        <DialogDescription className="text-muted-foreground">
                            {t('fitness.gym.newExerciseDesc')}
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleCreateExercise} className="space-y-4">
                        <div className="space-y-2">
                            <Label
                                htmlFor="ex-name"
                                className="text-muted-foreground"
                            >
                                {t('fitness.gym.name')}
                            </Label>
                            <Input
                                id="ex-name"
                                value={data.name}
                                onChange={(e) =>
                                    setData('name', e.target.value)
                                }
                                placeholder={t('fitness.gym.namePlaceholder')}
                                className="h-11 border-border bg-background text-base text-foreground placeholder:text-muted-foreground/60 focus-visible:ring-primary"
                                required
                            />
                            {errors.name && (
                                <p className="text-xs text-red-400">
                                    {errors.name}
                                </p>
                            )}
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label className="text-muted-foreground">
                                    {t('fitness.gym.muscleGroup')}
                                </Label>
                                <Select
                                    value={data.muscle_group}
                                    onValueChange={(v) =>
                                        setData('muscle_group', v)
                                    }
                                >
                                    <SelectTrigger className="h-11 border-border bg-background text-base text-foreground">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent className="border-border bg-background text-foreground">
                                        {[
                                            'Chest',
                                            'Back',
                                            'Legs',
                                            'Arms',
                                            'Shoulders',
                                            'Core',
                                            'Full Body',
                                        ].map((g) => (
                                            <SelectItem
                                                key={g}
                                                value={g}
                                                className="focus:bg-muted focus:text-foreground"
                                            >
                                                {MUSCLE_GROUP_KEYS[g]
                                                    ? t(MUSCLE_GROUP_KEYS[g])
                                                    : g}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                {errors.muscle_group && (
                                    <p className="text-xs text-red-400">
                                        {errors.muscle_group}
                                    </p>
                                )}
                            </div>
                            <div className="space-y-2">
                                <Label className="text-muted-foreground">
                                    {t('fitness.gym.type')}
                                </Label>
                                <Select
                                    value={data.type}
                                    onValueChange={(v) => setData('type', v)}
                                >
                                    <SelectTrigger className="h-11 border-border bg-background text-base text-foreground">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent className="border-border bg-background text-foreground">
                                        {[
                                            'Compound',
                                            'Isolation',
                                            'Machine',
                                            'Bodyweight',
                                            'Cardio',
                                        ].map((typeValue) => (
                                            <SelectItem
                                                key={typeValue}
                                                value={typeValue}
                                                className="focus:bg-muted focus:text-foreground"
                                            >
                                                {EXERCISE_TYPE_KEYS[typeValue]
                                                    ? trType(typeValue, t)
                                                    : typeValue}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                {errors.type && (
                                    <p className="text-xs text-red-400">
                                        {errors.type}
                                    </p>
                                )}
                            </div>
                        </div>
                        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setShowNewExercise(false)}
                                className="min-h-[44px] w-full border-border bg-transparent text-muted-foreground hover:bg-background hover:text-foreground sm:w-auto"
                            >
                                {t('fitness.gym.cancel')}
                            </Button>
                            <Button
                                type="submit"
                                disabled={processing}
                                className="min-h-[44px] w-full bg-primary font-black text-primary-foreground hover:bg-primary/90 sm:w-auto"
                            >
                                {processing
                                    ? t('fitness.gym.saving')
                                    : t('fitness.gym.createExercise')}
                            </Button>
                        </div>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Picker de rutina */}
            <Dialog
                open={routinePickerOpen}
                onOpenChange={(open) => {
                    setRoutinePickerOpen(open);
                    if (!open) setConflictError('');
                }}
            >
                <DialogContent className="custom-scrollbar max-h-[92dvh] overflow-y-auto border-border bg-card text-foreground sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-foreground">
                            <span className="material-symbols-outlined text-primary">
                                edit_calendar
                            </span>
                            {t('fitness.gym.pickerTitle')}
                        </DialogTitle>
                        <DialogDescription className="text-muted-foreground">
                            {t('fitness.gym.pickerDesc')}
                        </DialogDescription>
                    </DialogHeader>
                    {conflictError && (
                        <div
                            role="alert"
                            className="flex items-start gap-2 rounded-xl border border-primary/30 bg-primary/10 px-3 py-2.5 text-xs font-bold text-foreground"
                        >
                            <span className="material-symbols-outlined shrink-0 text-base text-primary">
                                error
                            </span>
                            <div className="min-w-0 flex-1">
                                <p>{conflictError}</p>
                                <button
                                    type="button"
                                    onClick={() => void resolveActiveWorkout()}
                                    className="mt-1 inline-flex items-center gap-1 text-[10px] font-black tracking-widest text-primary uppercase hover:underline"
                                >
                                    <span className="material-symbols-outlined text-xs">
                                        refresh
                                    </span>
                                    {t('fitness.gym.retry')}
                                </button>
                            </div>
                        </div>
                    )}
                    <div className="space-y-3">
                        {routines.length === 0 ? (
                            <div className="flex flex-col items-center justify-center py-10 text-center">
                                <span className="material-symbols-outlined mb-2 text-4xl text-muted-foreground/30">
                                    library_books
                                </span>
                                <p className="text-sm font-bold text-foreground">
                                    {t('fitness.gym.noRoutines')}
                                </p>
                                <p className="mt-1 mb-4 text-xs text-muted-foreground">
                                    {t('fitness.gym.noRoutinesDesc')}
                                </p>
                                <Link
                                    href="/fitness/routines"
                                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-primary px-4 py-2 text-xs font-black tracking-widest text-primary-foreground uppercase transition hover:bg-primary/90"
                                >
                                    <span className="material-symbols-outlined text-sm">
                                        add
                                    </span>
                                    {t('fitness.gym.createRoutine')}
                                </Link>
                            </div>
                        ) : (
                            routines.map((routine) => {
                                const isExpanded =
                                    expandedRoutineId === routine.id;
                                return (
                                    <div
                                        key={routine.id}
                                        className={`rounded-xl border transition-all ${isExpanded ? 'border-primary/40 bg-foreground/5' : 'border-border bg-background/60'}`}
                                    >
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setExpandedRoutineId(
                                                    isExpanded
                                                        ? null
                                                        : routine.id,
                                                )
                                            }
                                            className="flex w-full items-center justify-between gap-3 rounded-t-xl p-4 text-left transition-colors hover:bg-foreground/5"
                                        >
                                            <div className="min-w-0 flex-1">
                                                <div className="flex items-center gap-2">
                                                    <h4 className="truncate font-bold text-foreground">
                                                        {routine.name}
                                                    </h4>
                                                    {routine.scheduled_date && (
                                                        <span className="shrink-0 rounded-full border border-primary/20 bg-primary/10 px-2 py-0.5 text-[9px] font-black tracking-widest text-primary uppercase">
                                                            {DAY_KEYS[
                                                                routine
                                                                    .scheduled_date
                                                            ]
                                                                ? t(
                                                                      DAY_KEYS[
                                                                          routine
                                                                              .scheduled_date
                                                                      ],
                                                                  ).slice(0, 3)
                                                                : routine.scheduled_date.slice(
                                                                      0,
                                                                      3,
                                                                  )}
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="mt-1 truncate text-[10px] font-black tracking-tighter text-muted-foreground uppercase">
                                                    {routine.focus} ·{' '}
                                                    {routine.exercises
                                                        .length === 1
                                                        ? t(
                                                              'fitness.gym.exerciseOne',
                                                              {
                                                                  count: routine
                                                                      .exercises
                                                                      .length,
                                                              },
                                                          )
                                                        : t(
                                                              'fitness.gym.exerciseMany',
                                                              {
                                                                  count: routine
                                                                      .exercises
                                                                      .length,
                                                              },
                                                          )}
                                                </p>
                                            </div>
                                            <span
                                                className={`material-symbols-outlined shrink-0 text-muted-foreground transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                                            >
                                                expand_more
                                            </span>
                                        </button>

                                        {isExpanded && (
                                            <div className="px-4 pb-3">
                                                <ul className="space-y-1.5 border-t border-border pt-3">
                                                    {routine.exercises
                                                        .length === 0 ? (
                                                        <li className="text-xs text-muted-foreground">
                                                            {t(
                                                                'fitness.gym.noRoutineExercises',
                                                            )}
                                                        </li>
                                                    ) : (
                                                        routine.exercises.map(
                                                            (ex, idx) => (
                                                                <li
                                                                    key={`${routine.id}-${ex.name}-${idx}`}
                                                                    className="flex items-center gap-2 text-xs text-muted-foreground"
                                                                >
                                                                    <span className="h-1 w-1 shrink-0 rounded-full bg-primary" />
                                                                    <span className="font-medium text-foreground">
                                                                        {
                                                                            ex.name
                                                                        }
                                                                    </span>
                                                                    <span className="ml-auto font-mono tabular-nums">
                                                                        {ex
                                                                            .pivot
                                                                            ?.target_sets ??
                                                                            '-'}{' '}
                                                                        ×{' '}
                                                                        {ex
                                                                            .pivot
                                                                            ?.target_reps ??
                                                                            '-'}
                                                                        {ex
                                                                            .pivot
                                                                            ?.target_weight
                                                                            ? ` · ${ex.pivot.target_weight} kg`
                                                                            : ''}
                                                                    </span>
                                                                </li>
                                                            ),
                                                        )
                                                    )}
                                                </ul>
                                                <div className="flex justify-end pt-3">
                                                    <Button
                                                        type="button"
                                                        onClick={() =>
                                                            startRoutine(
                                                                routine.id,
                                                            )
                                                        }
                                                        className="bg-primary text-xs font-black text-primary-foreground hover:bg-primary/90"
                                                    >
                                                        {t(
                                                            'fitness.gym.startWithRoutine',
                                                        )}
                                                    </Button>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                );
                            })
                        )}
                    </div>
                </DialogContent>
            </Dialog>

            {/* Dialog de conflicto: ya hay un workout activo */}
            <Dialog
                open={conflictWorkout !== null}
                onOpenChange={(open) => {
                    if (!open) {
                        setConflictWorkout(null);
                        setPendingRoutineId(null);
                        setConflictError('');
                    }
                }}
            >
                <DialogContent className="border-border bg-card text-foreground sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-foreground">
                            <span className="material-symbols-outlined text-primary">
                                warning
                            </span>
                            {t('fitness.gym.activeTitle')}
                        </DialogTitle>
                        <DialogDescription className="text-muted-foreground">
                            {conflictWorkout?.routine?.name
                                ? t('fitness.gym.activeDescNamed', {
                                      name: conflictWorkout.routine.name,
                                  })
                                : t('fitness.gym.activeDescQuick')}{' '}
                            {t('fitness.gym.activeDescSuffix')}
                        </DialogDescription>
                    </DialogHeader>
                    <div className="rounded-xl border border-border bg-background p-4 text-sm">
                        <p className="mb-1 text-xs font-bold tracking-widest text-muted-foreground uppercase">
                            {t('fitness.gym.activeSession')}
                        </p>
                        <p className="font-bold text-foreground">
                            {conflictWorkout?.routine?.name ??
                                t('fitness.gym.quickSession')}
                        </p>
                    </div>
                    <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={handleContinueActive}
                            className="min-h-[44px] w-full border-border bg-transparent text-muted-foreground hover:bg-background hover:text-foreground sm:w-auto"
                        >
                            {t('fitness.gym.continueActive')}
                        </Button>
                        <Button
                            type="button"
                            onClick={handleFinishAndStartRoutine}
                            className="min-h-[44px] w-full bg-primary font-black text-primary-foreground hover:bg-primary/90 sm:w-auto"
                        >
                            {t('fitness.gym.finishAndStart')}
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>

            {/* Modal de progresión */}
            <Dialog
                open={progressionFor !== null}
                onOpenChange={(open) => {
                    if (!open) setProgressionFor(null);
                }}
            >
                <DialogContent className="custom-scrollbar max-h-[92dvh] overflow-y-auto border-border bg-card text-foreground sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-foreground">
                            <span className="material-symbols-outlined text-primary">
                                monitoring
                            </span>
                            {progressionFor?.exerciseName ??
                                t('fitness.gym.progressionTitle')}
                        </DialogTitle>
                        <DialogDescription className="text-muted-foreground">
                            {t('fitness.gym.progressionDesc')}
                        </DialogDescription>
                    </DialogHeader>

                    {progressionFor === null ? null : progressionFor.loading ? (
                        <div className="space-y-3" aria-busy="true">
                            <div className="h-24 animate-pulse rounded-xl border border-border bg-background" />
                            <div className="h-8 animate-pulse rounded-lg border border-border bg-background" />
                            <div className="h-8 animate-pulse rounded-lg border border-border bg-background" />
                        </div>
                    ) : progressionFor.error ? (
                        <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
                            <span className="material-symbols-outlined text-4xl text-red-400">
                                cloud_off
                            </span>
                            <p className="text-sm font-bold text-foreground">
                                {progressionFor.error}
                            </p>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={retryProgression}
                                className="min-h-[44px] border-border bg-transparent text-muted-foreground hover:bg-background hover:text-foreground"
                            >
                                {t('fitness.gym.tryAgain')}
                            </Button>
                        </div>
                    ) : progressionFor.rows.length === 0 ? (
                        <div className="flex flex-col items-center justify-center gap-3 py-14 text-center">
                            <span className="material-symbols-outlined text-5xl text-muted-foreground/30">
                                timeline
                            </span>
                            <p className="text-sm font-bold text-foreground">
                                {t('fitness.gym.noSessions')}
                            </p>
                            <p className="text-xs text-muted-foreground">
                                {t('fitness.gym.noSessionsDesc')}
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-5">
                            <ProgressionSparkline rows={progressionFor.rows} />
                            <div className="overflow-hidden rounded-xl border border-border">
                                <div className="grid grid-cols-[1.2fr_1fr_1fr_1fr_1fr] gap-3 bg-background px-4 py-2 text-[9px] font-black tracking-widest text-muted-foreground uppercase">
                                    <span>{t('fitness.gym.col.date')}</span>
                                    <span className="text-right">
                                        {t('fitness.gym.col.maxWeight')}
                                    </span>
                                    <span className="text-right">
                                        {t('fitness.gym.col.oneRm')}
                                    </span>
                                    <span className="text-right">
                                        {t('fitness.gym.col.tonnage')}
                                    </span>
                                    <span className="text-right">
                                        {t('fitness.gym.col.completedSets')}
                                    </span>
                                </div>
                                {progressionFor.rows.map((row) => (
                                    <div
                                        key={row.workout_id}
                                        className="grid grid-cols-[1.2fr_1fr_1fr_1fr_1fr] gap-3 border-t border-border/60 px-4 py-2 text-xs transition-colors hover:bg-foreground/5"
                                    >
                                        <span className="font-medium text-muted-foreground">
                                            {formatShortDate(row.date)}
                                        </span>
                                        <span className="font-bold text-foreground tabular-nums">
                                            {row.best_weight}kg
                                        </span>
                                        <span className="text-foreground tabular-nums">
                                            {row.best_1rm}kg
                                        </span>
                                        <span className="text-muted-foreground tabular-nums">
                                            {row.volume.toLocaleString()}kg
                                        </span>
                                        <span className="text-right text-muted-foreground tabular-nums">
                                            {row.completed_sets}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </DialogContent>
            </Dialog>

            <style
                dangerouslySetInnerHTML={{
                    __html: `
                .custom-scrollbar::-webkit-scrollbar {
                    width: 4px;
                }
                .custom-scrollbar::-webkit-scrollbar-track {
                    background: transparent;
                }
                .custom-scrollbar::-webkit-scrollbar-thumb {
                    background: var(--border);
                    border-radius: 10px;
                }
                .custom-scrollbar::-webkit-scrollbar-thumb:hover {
                    background: var(--primary);
                }
                .no-scrollbar::-webkit-scrollbar {
                    display: none;
                }
                .no-scrollbar {
                    -ms-overflow-style: none;
                    scrollbar-width: none;
                }
            `,
                }}
            />
        </>
    );
}
