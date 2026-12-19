import { Head, Link, router, usePage, useForm } from '@inertiajs/react';
import { useState } from 'react';
import type { TranslationKey } from '@/lib/i18n';
import { useTranslation } from '@/lib/i18n';
import type { SharedData } from '@/types';

interface AiRoutine {
    name: string;
    focus: string;
    exercises: {
        name: string;
        sets: number;
        reps: string;
        notes?: string;
    }[];
}

interface AiEnabled {
    ai_enabled?: boolean;
}

interface Routine {
    id: number;
    name: string;
    focus: string;
    scheduled_date: string;
    exercises: any[];
}

const DAY_KEYS: Record<string, TranslationKey> = {
    Monday: 'fitness.routines.day.monday',
    Tuesday: 'fitness.routines.day.tuesday',
    Wednesday: 'fitness.routines.day.wednesday',
    Thursday: 'fitness.routines.day.thursday',
    Friday: 'fitness.routines.day.friday',
    Saturday: 'fitness.routines.day.saturday',
    Sunday: 'fitness.routines.day.sunday',
};

interface Props {
    routines: Routine[];
    exercises: any[];
}

export default function Routines({ routines, exercises }: Props) {
    const { t } = useTranslation();
    const { auth } = usePage<SharedData>().props;
    const user = auth.user as unknown as AiEnabled;
    const aiEnabled = user?.ai_enabled ?? false;

    const days = [
        'Monday',
        'Tuesday',
        'Wednesday',
        'Thursday',
        'Friday',
        'Saturday',
        'Sunday',
    ];
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

    // AI Routine Builder state
    const [aiRoutine, setAiRoutine] = useState<AiRoutine | null>(null);
    const [loadingAiRoutine, setLoadingAiRoutine] = useState(false);
    const [aiRoutineError, setAiRoutineError] = useState('');

    const { data, setData, post, processing, errors, reset } = useForm({
        name: '',
        focus: '',
        scheduled_date: '',
        exercises: [] as any[],
    });

    const handleAddExerciseRow = () => {
        setData('exercises', [
            ...data.exercises,
            {
                name: '',
                target_sets: '',
                target_reps: '',
                target_weight: '',
                notes: '',
            },
        ]);
    };

    const handleRemoveExerciseRow = (index: number) => {
        const newExercises = [...data.exercises];
        newExercises.splice(index, 1);
        setData('exercises', newExercises);
    };

    const handleExerciseChange = (index: number, field: string, value: any) => {
        const newExercises = [...data.exercises];
        newExercises[index] = { ...newExercises[index], [field]: value };

        // Auto-fill details if existing exercise is selected
        if (field === 'name') {
            const existingExercise = exercises.find((e) => e.name === value);
            if (existingExercise) {
                newExercises[index].id = existingExercise.id;
            } else {
                delete newExercises[index].id;
            }
        }

        setData('exercises', newExercises);
    };

    const [editingRoutineId, setEditingRoutineId] = useState<number | null>(
        null,
    );

    const handleEditRoutine = (routine: any) => {
        setEditingRoutineId(routine.id);
        setData({
            name: routine.name,
            focus: routine.focus || '',
            scheduled_date: routine.scheduled_date || '',
            exercises: routine.exercises.map((e: any) => ({
                id: e.id,
                name: e.name,
                target_sets: e.pivot?.target_sets || '',
                target_reps: e.pivot?.target_reps || '',
                target_weight: e.pivot?.target_weight || '',
                notes: e.pivot?.notes || '',
                muscle_group: e.muscle_group,
                type: e.type,
            })),
        });
        setIsCreateModalOpen(true);
    };

    const handleDeleteRoutine = (routineId: number) => {
        if (confirm(t('fitness.routines.confirmDelete'))) {
            router.delete(`/gym/routines/${routineId}`);
        }
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        if (editingRoutineId) {
            router.put(`/gym/routines/${editingRoutineId}`, data, {
                onSuccess: () => {
                    setIsCreateModalOpen(false);
                    reset();
                    setEditingRoutineId(null);
                },
            });
        } else {
            post('/fitness/routines', {
                onSuccess: () => {
                    setIsCreateModalOpen(false);
                    reset();
                },
            });
        }
    };

    // ... (rest of the component)

    const handleStartRoutine = (routineId: number) => {
        router.post(
            '/gym/workouts',
            {
                routine_id: routineId,
                started_at: new Date().toISOString(),
            },
            {
                onSuccess: () => {
                    router.visit('/fitness/gym');
                },
            },
        );
    };

    const fetchAiRoutine = async () => {
        setLoadingAiRoutine(true);
        setAiRoutineError('');
        try {
            const res = await fetch('/ai/generate-routine', {
                headers: { Accept: 'application/json' },
            });
            if (res.ok) {
                const data = await res.json();
                if (data.routine) {
                    setAiRoutine(data.routine);
                } else {
                    setAiRoutineError(
                        data.message || t('fitness.routines.couldNotGenerate'),
                    );
                }
            } else {
                setAiRoutineError(t('fitness.routines.failedGenerate'));
            }
        } catch {
            setAiRoutineError(t('fitness.routines.networkError'));
        } finally {
            setLoadingAiRoutine(false);
        }
    };

    const handleUseAiRoutine = (routine: AiRoutine) => {
        setData({
            name: routine.name,
            focus: routine.focus || '',
            scheduled_date: '',
            exercises: routine.exercises.map((e) => ({
                name: e.name,
                target_sets: e.sets,
                target_reps: e.reps,
                target_weight: '',
                notes: e.notes || '',
            })),
        });
        setAiRoutine(null);
        setIsCreateModalOpen(true);
    };

    return (
        <>
            <Head title={t('fitness.routines.metaTitle')} />

            <div className="custom-scrollbar mx-auto h-full max-w-7xl overflow-y-auto p-6 lg:p-10">
                <header className="mb-10 flex animate-in flex-col justify-between gap-6 duration-700 fade-in slide-in-from-bottom-4 md:flex-row md:items-end">
                    <div>
                        <h1 className="mb-3 text-4xl leading-none font-black tracking-tight text-foreground">
                            {t('fitness.routines.title')}
                        </h1>
                        <p className="text-xs font-medium tracking-[0.2em] text-muted-foreground uppercase">
                            {t('fitness.routines.subtitle')}
                        </p>
                    </div>
                    <button
                        onClick={() => setIsCreateModalOpen(true)}
                        className="hover:bg-primary-hover flex items-center gap-2 rounded-xl bg-primary px-8 py-3 text-sm font-black text-primary-foreground shadow-lg transition-all hover:scale-105 active:scale-95"
                    >
                        <span className="material-symbols-outlined font-black">
                            add
                        </span>
                        {t('fitness.routines.createNew')}
                    </button>
                </header>

                {/* AI Routine Builder */}
                <div className="mb-8 rounded-2xl border border-border bg-card p-6">
                    <div className="mb-4 flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
                            <span className="material-symbols-outlined">
                                auto_awesome
                            </span>
                        </div>
                        <div>
                            <h3 className="text-lg font-black text-foreground">
                                {t('fitness.routines.aiTitle')}
                            </h3>
                            <p className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                {t('fitness.routines.aiSubtitle')}
                            </p>
                        </div>
                    </div>

                    {!aiEnabled ? (
                        <div className="rounded-xl border border-border bg-background p-4 text-center">
                            <span className="material-symbols-outlined mb-2 block text-3xl text-muted-foreground/30">
                                settings
                            </span>
                            <p className="text-sm text-muted-foreground">
                                {t('fitness.routines.aiNotConfigured')}{' '}
                                <a
                                    href="/settings/profile"
                                    className="text-primary underline"
                                >
                                    {t('fitness.routines.settings')}
                                </a>
                                .
                            </p>
                        </div>
                    ) : (
                        <>
                            {!aiRoutine && !aiRoutineError && (
                                <button
                                    type="button"
                                    onClick={fetchAiRoutine}
                                    disabled={loadingAiRoutine}
                                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-primary/20 bg-primary/10 py-3 text-sm font-black text-primary transition-all hover:bg-primary/20"
                                >
                                    {loadingAiRoutine ? (
                                        <>
                                            <span className="material-symbols-outlined animate-spin">
                                                progress_activity
                                            </span>
                                            {t('fitness.routines.analyzing')}
                                        </>
                                    ) : (
                                        <>
                                            <span className="material-symbols-outlined">
                                                fitness_center
                                            </span>
                                            {t('fitness.routines.generate')}
                                        </>
                                    )}
                                </button>
                            )}

                            {aiRoutineError && (
                                <div className="rounded-xl border border-red-400/20 bg-red-400/10 p-4 text-center">
                                    <p className="text-sm text-red-400">
                                        {aiRoutineError}
                                    </p>
                                    <button
                                        type="button"
                                        onClick={fetchAiRoutine}
                                        className="mt-2 text-xs font-bold text-primary hover:underline"
                                    >
                                        {t('fitness.routines.tryAgain')}
                                    </button>
                                </div>
                            )}

                            {aiRoutine && (
                                <div className="rounded-xl border border-primary/20 bg-background p-5">
                                    <div className="mb-3 flex items-center justify-between">
                                        <div>
                                            <h4 className="text-lg font-black text-foreground">
                                                {aiRoutine.name}
                                            </h4>
                                            <p className="text-xs font-medium tracking-tighter text-muted-foreground uppercase">
                                                {aiRoutine.focus}
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setAiRoutine(null)}
                                            className="text-xs text-muted-foreground hover:text-foreground"
                                        >
                                            {t('fitness.routines.clear')}
                                        </button>
                                    </div>
                                    <div className="mb-4 space-y-2">
                                        {aiRoutine.exercises.map((ex, idx) => (
                                            <div
                                                key={idx}
                                                className="flex items-center gap-3 text-sm"
                                            >
                                                <span className="font-black text-primary">
                                                    {idx + 1}.
                                                </span>
                                                <span className="flex-1 font-bold text-foreground">
                                                    {ex.name}
                                                </span>
                                                <span className="text-muted-foreground">
                                                    {ex.sets} × {ex.reps}
                                                </span>
                                                {ex.notes && (
                                                    <span className="text-xs text-muted-foreground">
                                                        ({ex.notes})
                                                    </span>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                    <div className="flex gap-2">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                handleUseAiRoutine(aiRoutine)
                                            }
                                            className="hover:bg-primary-hover flex-1 rounded-lg border border-primary/20 bg-primary py-2 text-[10px] font-black tracking-widest text-primary-foreground uppercase transition-all"
                                        >
                                            {t('fitness.routines.useThis')}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={fetchAiRoutine}
                                            className="rounded-lg border border-border bg-foreground/5 px-4 py-2 text-[10px] font-black tracking-widest text-foreground uppercase transition-all hover:bg-foreground/10"
                                        >
                                            {t('fitness.routines.regenerate')}
                                        </button>
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </div>

                <div className="mb-16 grid grid-cols-1 gap-8 lg:grid-cols-3">
                    {/* Weekly Schedule Overview */}
                    <div className="space-y-4 lg:col-span-2">
                        <h3 className="mb-4 flex items-center gap-2 text-xl font-bold text-foreground">
                            <span className="material-symbols-outlined text-primary">
                                calendar_month
                            </span>
                            {t('fitness.routines.weeklySchedule')}
                        </h3>
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            {days.map((day) => {
                                const routine = routines.find(
                                    (r) => r.scheduled_date === day,
                                );
                                return (
                                    <div
                                        key={day}
                                        className={`rounded-2xl border p-5 transition-all ${routine ? 'border-border bg-card shadow-md' : 'border-dashed border-border/50 bg-background'}`}
                                    >
                                        <div className="mb-3 flex items-start justify-between">
                                            <span className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                                {t(DAY_KEYS[day])}
                                            </span>
                                            {routine && (
                                                <span className="rounded border border-primary/20 bg-primary/10 px-2 py-0.5 text-[9px] font-black text-primary uppercase">
                                                    {t(
                                                        'fitness.routines.scheduled',
                                                    )}
                                                </span>
                                            )}
                                        </div>
                                        {routine ? (
                                            <div>
                                                <div className="flex items-start justify-between">
                                                    <h4 className="mb-1 text-lg font-bold text-foreground">
                                                        {routine.name}
                                                    </h4>
                                                    <div className="flex gap-1">
                                                        <button
                                                            onClick={() =>
                                                                handleEditRoutine(
                                                                    routine,
                                                                )
                                                            }
                                                            className="p-1 text-muted-foreground transition-colors hover:text-primary"
                                                        >
                                                            <span className="material-symbols-outlined text-base">
                                                                edit
                                                            </span>
                                                        </button>
                                                        <button
                                                            onClick={() =>
                                                                handleDeleteRoutine(
                                                                    routine.id,
                                                                )
                                                            }
                                                            className="p-1 text-muted-foreground transition-colors hover:text-red-400"
                                                        >
                                                            <span className="material-symbols-outlined text-base">
                                                                delete
                                                            </span>
                                                        </button>
                                                    </div>
                                                </div>
                                                <p className="mb-4 text-xs font-medium text-muted-foreground">
                                                    {routine.focus}
                                                </p>
                                                <div className="flex gap-2">
                                                    <button
                                                        onClick={() =>
                                                            handleStartRoutine(
                                                                routine.id,
                                                            )
                                                        }
                                                        className="flex-1 rounded-lg border border-border bg-foreground/5 py-2 text-[10px] font-black tracking-widest text-foreground uppercase transition-all hover:bg-foreground/10"
                                                    >
                                                        {t(
                                                            'fitness.routines.startToday',
                                                        )}
                                                    </button>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="flex h-20 flex-col items-center justify-center text-center opacity-40">
                                                <span className="material-symbols-outlined mb-1 text-2xl">
                                                    event_busy
                                                </span>
                                                <p className="text-[10px] font-black tracking-widest uppercase">
                                                    {t(
                                                        'fitness.routines.restDay',
                                                    )}
                                                </p>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* All Routines List */}
                    <div className="space-y-6">
                        <h3 className="mb-4 flex items-center gap-2 text-xl font-bold text-foreground">
                            <span className="material-symbols-outlined text-primary">
                                library_books
                            </span>
                            {t('fitness.routines.library')}
                        </h3>
                        <div className="space-y-4">
                            {routines.map((routine) => (
                                <div
                                    key={routine.id}
                                    className="group rounded-2xl border border-border bg-card p-5 transition-all hover:border-primary/50"
                                >
                                    <h4 className="mb-1 flex items-center justify-between font-bold text-foreground">
                                        {routine.name}
                                        <div className="flex gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                                            <button
                                                onClick={() =>
                                                    handleEditRoutine(routine)
                                                }
                                                className="p-1 text-muted-foreground transition-colors hover:text-primary"
                                            >
                                                <span className="material-symbols-outlined text-lg">
                                                    edit
                                                </span>
                                            </button>
                                            <button
                                                onClick={() =>
                                                    handleDeleteRoutine(
                                                        routine.id,
                                                    )
                                                }
                                                className="p-1 text-muted-foreground transition-colors hover:text-red-400"
                                            >
                                                <span className="material-symbols-outlined text-lg">
                                                    delete
                                                </span>
                                            </button>
                                        </div>
                                    </h4>
                                    <div className="mb-4 flex items-center justify-between">
                                        <p className="text-xs font-medium tracking-tighter text-muted-foreground uppercase">
                                            {routine.focus}
                                        </p>
                                        {routine.scheduled_date && (
                                            <span className="rounded border border-primary/20 bg-primary/10 px-2 py-0.5 text-[9px] font-black text-primary uppercase">
                                                {DAY_KEYS[
                                                    routine.scheduled_date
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
                                    <div className="flex items-center justify-between text-[10px] font-black text-muted-foreground">
                                        <span>
                                            {t(
                                                'fitness.routines.exercisesCount',
                                                {
                                                    count: routine.exercises
                                                        .length,
                                                },
                                            )}
                                        </span>
                                        <button
                                            onClick={() =>
                                                handleStartRoutine(routine.id)
                                            }
                                            className="group/btn flex items-center gap-1 text-primary hover:underline"
                                        >
                                            {t('fitness.routines.useRoutine')}
                                            <span className="material-symbols-outlined text-sm transition-transform group-hover/btn:translate-x-1">
                                                arrow_forward
                                            </span>
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Create Routine Modal */}
                {isCreateModalOpen && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
                        <div className="flex max-h-[90vh] w-full max-w-4xl animate-in flex-col overflow-hidden rounded-3xl border border-border bg-background shadow-2xl duration-300 zoom-in-95 fade-in">
                            <div className="flex items-center justify-between border-b border-border bg-card p-6">
                                <h3 className="text-2xl font-black text-foreground">
                                    {editingRoutineId
                                        ? t('fitness.routines.editTitle')
                                        : t('fitness.routines.createTitle')}
                                </h3>
                                <button
                                    onClick={() => {
                                        setIsCreateModalOpen(false);
                                        setEditingRoutineId(null);
                                        reset();
                                    }}
                                    className="text-muted-foreground transition-colors hover:text-foreground"
                                >
                                    <span className="material-symbols-outlined">
                                        close
                                    </span>
                                </button>
                            </div>

                            <form
                                onSubmit={submit}
                                className="custom-scrollbar flex-1 overflow-y-auto p-6 md:p-8"
                            >
                                <div className="mb-8 grid grid-cols-1 gap-6 md:grid-cols-2">
                                    <div className="space-y-2">
                                        <label className="text-xs font-black tracking-widest text-muted-foreground uppercase">
                                            {t('fitness.routines.routineName')}
                                        </label>
                                        <input
                                            type="text"
                                            value={data.name}
                                            onChange={(e) =>
                                                setData('name', e.target.value)
                                            }
                                            className="w-full rounded-xl border border-border bg-card px-4 py-3 text-foreground transition-all outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                                            placeholder={t(
                                                'fitness.routines.routineNamePlaceholder',
                                            )}
                                        />
                                        {errors.name && (
                                            <p className="mt-1 text-xs text-red-400">
                                                {errors.name}
                                            </p>
                                        )}
                                    </div>
                                    <div className="space-y-2">
                                        <label className="text-xs font-black tracking-widest text-muted-foreground uppercase">
                                            {t('fitness.routines.focus')}
                                        </label>
                                        <input
                                            type="text"
                                            value={data.focus}
                                            onChange={(e) =>
                                                setData('focus', e.target.value)
                                            }
                                            className="w-full rounded-xl border border-border bg-card px-4 py-3 text-foreground transition-all outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                                            placeholder={t(
                                                'fitness.routines.focusPlaceholder',
                                            )}
                                        />
                                        {errors.focus && (
                                            <p className="mt-1 text-xs text-red-400">
                                                {errors.focus}
                                            </p>
                                        )}
                                    </div>
                                    <div className="space-y-2 md:col-span-2">
                                        <label className="text-xs font-black tracking-widest text-muted-foreground uppercase">
                                            {t('fitness.routines.scheduledDay')}
                                        </label>
                                        <div className="grid grid-cols-4 gap-2 md:grid-cols-7">
                                            {days.map((day) => (
                                                <button
                                                    key={day}
                                                    type="button"
                                                    onClick={() =>
                                                        setData(
                                                            'scheduled_date',
                                                            data.scheduled_date ===
                                                                day
                                                                ? ''
                                                                : day,
                                                        )
                                                    }
                                                    className={`rounded-lg border px-2 py-2 text-xs font-bold transition-all ${
                                                        data.scheduled_date ===
                                                        day
                                                            ? 'border-primary bg-primary text-primary-foreground'
                                                            : 'border-border bg-background text-muted-foreground hover:border-primary/50'
                                                    }`}
                                                >
                                                    {t(DAY_KEYS[day]).slice(
                                                        0,
                                                        3,
                                                    )}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                <div className="mb-8 space-y-4">
                                    <div className="flex items-center justify-between">
                                        <label className="text-xs font-black tracking-widest text-muted-foreground uppercase">
                                            {t('fitness.routines.exercises')}
                                        </label>
                                        <button
                                            type="button"
                                            onClick={handleAddExerciseRow}
                                            className="hover:text-primary-hover flex items-center gap-1 text-xs font-bold text-primary"
                                        >
                                            <span className="material-symbols-outlined text-sm">
                                                add
                                            </span>
                                            {t('fitness.routines.addExercise')}
                                        </button>
                                    </div>

                                    {data.exercises.map((exercise, index) => (
                                        <div
                                            key={index}
                                            className="animate-in rounded-xl border border-border bg-card/50 p-4 fade-in slide-in-from-top-2"
                                        >
                                            <div className="mb-3 flex items-start justify-between gap-4">
                                                <div className="flex-1">
                                                    <input
                                                        type="text"
                                                        list={`exercises-list-${index}`}
                                                        value={exercise.name}
                                                        onChange={(e) =>
                                                            handleExerciseChange(
                                                                index,
                                                                'name',
                                                                e.target.value,
                                                            )
                                                        }
                                                        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
                                                        placeholder={t(
                                                            'fitness.routines.exerciseNamePlaceholder',
                                                        )}
                                                    />
                                                    <datalist
                                                        id={`exercises-list-${index}`}
                                                    >
                                                        {exercises.map((e) => (
                                                            <option
                                                                key={e.id}
                                                                value={e.name}
                                                            />
                                                        ))}
                                                    </datalist>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        handleRemoveExerciseRow(
                                                            index,
                                                        )
                                                    }
                                                    className="p-1 text-red-400 hover:text-red-300"
                                                >
                                                    <span className="material-symbols-outlined text-lg">
                                                        delete
                                                    </span>
                                                </button>
                                            </div>
                                            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                                                <div>
                                                    <input
                                                        type="number"
                                                        value={
                                                            exercise.target_sets
                                                        }
                                                        onChange={(e) =>
                                                            handleExerciseChange(
                                                                index,
                                                                'target_sets',
                                                                e.target.value,
                                                            )
                                                        }
                                                        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground outline-none focus:border-primary"
                                                        placeholder={t(
                                                            'fitness.routines.setsPlaceholder',
                                                        )}
                                                    />
                                                </div>
                                                <div>
                                                    <input
                                                        type="text"
                                                        value={
                                                            exercise.target_reps
                                                        }
                                                        onChange={(e) =>
                                                            handleExerciseChange(
                                                                index,
                                                                'target_reps',
                                                                e.target.value,
                                                            )
                                                        }
                                                        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground outline-none focus:border-primary"
                                                        placeholder={t(
                                                            'fitness.routines.repsPlaceholder',
                                                        )}
                                                    />
                                                </div>
                                                <div>
                                                    <input
                                                        type="text"
                                                        value={
                                                            exercise.target_weight
                                                        }
                                                        onChange={(e) =>
                                                            handleExerciseChange(
                                                                index,
                                                                'target_weight',
                                                                e.target.value,
                                                            )
                                                        }
                                                        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground outline-none focus:border-primary"
                                                        placeholder={t(
                                                            'fitness.routines.weightPlaceholder',
                                                        )}
                                                    />
                                                </div>
                                                <div>
                                                    <input
                                                        type="text"
                                                        value={exercise.notes}
                                                        onChange={(e) =>
                                                            handleExerciseChange(
                                                                index,
                                                                'notes',
                                                                e.target.value,
                                                            )
                                                        }
                                                        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground outline-none focus:border-primary"
                                                        placeholder={t(
                                                            'fitness.routines.notesPlaceholder',
                                                        )}
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    ))}

                                    {data.exercises.length === 0 && (
                                        <div className="rounded-xl border-2 border-dashed border-border py-8 text-center">
                                            <p className="mb-2 text-sm text-muted-foreground">
                                                {t(
                                                    'fitness.routines.noExercises',
                                                )}
                                            </p>
                                            <button
                                                type="button"
                                                onClick={handleAddExerciseRow}
                                                className="text-sm font-bold text-primary hover:underline"
                                            >
                                                {t(
                                                    'fitness.routines.addFirstExercise',
                                                )}
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </form>

                            <div className="flex justify-end gap-3 border-t border-border bg-card p-6">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setIsCreateModalOpen(false);
                                        setEditingRoutineId(null);
                                        reset();
                                    }}
                                    className="rounded-xl px-6 py-2 font-bold text-muted-foreground transition-colors hover:text-foreground"
                                >
                                    {t('common.cancel')}
                                </button>
                                <button
                                    onClick={submit}
                                    disabled={processing}
                                    className="hover:bg-primary-hover rounded-xl bg-primary px-8 py-2 font-black text-primary-foreground shadow-lg transition-all hover:scale-105 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    {processing
                                        ? t('fitness.routines.saving')
                                        : editingRoutineId
                                          ? t('fitness.routines.update')
                                          : t('fitness.routines.create')}
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            <style
                dangerouslySetInnerHTML={{
                    __html: `
                .custom-scrollbar::-webkit-scrollbar { width: 4px; }
                .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
                .custom-scrollbar::-webkit-scrollbar-thumb { background: var(--border); border-radius: 10px; }
                .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: var(--primary); }
            `,
                }}
            />
        </>
    );
}
