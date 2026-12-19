import { Head, router, useForm, usePage } from '@inertiajs/react';
import { useEffect, useMemo, useState } from 'react';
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
import type { TranslationKey } from '@/lib/i18n';
import { useTranslation } from '@/lib/i18n';
import type { SharedData } from '@/types';

interface MealSuggestion {
    name: string;
    calories: number;
    protein: number;
    carbs: number;
    fats: number;
    reason: string;
}

interface AiEnabled {
    ai_enabled?: boolean;
}

interface Food {
    id: number;
    name: string;
    brand?: string | null;
    calories: number;
    protein: number | string;
    carbs: number | string;
    fats: number | string;
    serving_size?: number | string | null;
    serving_unit?: string | null;
}

interface MealItem {
    id: number;
    quantity: number | string;
    calories_snapshot: number | string;
    protein_snapshot: number | string;
    carbs_snapshot: number | string;
    fats_snapshot: number | string;
    food: Food;
}

interface MealLog {
    id: number;
    date: string;
    meal_type: string;
    items: MealItem[];
}

interface Props {
    logs: MealLog[];
    currentDate: string;
}

const MEAL_KEYS: Record<string, TranslationKey> = {
    breakfast: 'fitness.nutrition.meal.breakfast',
    lunch: 'fitness.nutrition.meal.lunch',
    dinner: 'fitness.nutrition.meal.dinner',
    snack: 'fitness.nutrition.meal.snack',
};

const IMC_ADVICE_KEYS: Record<string, TranslationKey> = {
    'fitness.nutrition.imc.normal': 'fitness.nutrition.imcAdvice.normal',
    'fitness.nutrition.imc.overweight':
        'fitness.nutrition.imcAdvice.overweight',
    'fitness.nutrition.imc.underweight':
        'fitness.nutrition.imcAdvice.underweight',
    'fitness.nutrition.imc.obese': 'fitness.nutrition.imcAdvice.obese',
};

function calcIMC(
    weight: number | null,
    height: number | null,
): { imc: number | null; labelKey: TranslationKey | null; color: string } {
    if (!weight || !height || weight <= 0 || height <= 0)
        return { imc: null, labelKey: null, color: 'text-muted-foreground' };
    const hM = height > 3 ? height / 100 : height;
    const imc = weight / (hM * hM);
    if (imc < 18.5)
        return {
            imc,
            labelKey: 'fitness.nutrition.imc.underweight',
            color: 'text-blue-400',
        };
    if (imc < 25)
        return {
            imc,
            labelKey: 'fitness.nutrition.imc.normal',
            color: 'text-emerald-400',
        };
    if (imc < 30)
        return {
            imc,
            labelKey: 'fitness.nutrition.imc.overweight',
            color: 'text-amber-400',
        };
    return {
        imc,
        labelKey: 'fitness.nutrition.imc.obese',
        color: 'text-red-400',
    };
}

export default function Nutrition({ logs, currentDate }: Props) {
    const { t, locale } = useTranslation();
    const dateLocale = locale === 'en' ? 'en-US' : 'es-ES';
    const { auth } = usePage<SharedData>().props;
    const user = auth.user as unknown as {
        weight?: number | string | null;
        height?: number | string | null;
        target_weight?: number | string | null;
    };
    const aiEnabled = (user as unknown as AiEnabled).ai_enabled ?? false;

    const [dialogOpen, setDialogOpen] = useState(false);
    const [selectedMeal, setSelectedMeal] = useState<string>('breakfast');
    const [query, setQuery] = useState('');
    const [searchResults, setSearchResults] = useState<Food[]>([]);
    const [searching, setSearching] = useState(false);
    const [selectedFood, setSelectedFood] = useState<Food | null>(null);
    const [showCreateFood, setShowCreateFood] = useState(false);

    // AI Meal Assistant state
    const [mealSuggestion, setMealSuggestion] = useState<MealSuggestion | null>(
        null,
    );
    const [loadingMealSuggestion, setLoadingMealSuggestion] = useState(false);
    const [mealSuggestionError, setMealSuggestionError] = useState('');

    const form = useForm({
        date: currentDate,
        meal_type: 'breakfast' as string,
        food_id: '' as number | string,
        quantity: 1 as number,
    });

    const createFoodForm = useForm({
        name: '',
        brand: '',
        calories: '' as number | string,
        protein: '' as number | string,
        carbs: '' as number | string,
        fats: '' as number | string,
        serving_size: 100 as number | string,
        serving_unit: 'g' as string,
    });

    // Date navigation
    const changeDate = (offset: number) => {
        const d = new Date(currentDate);
        d.setDate(d.getDate() + offset);
        const iso = d.toISOString().slice(0, 10);
        router.get(
            '/fitness/nutrition',
            { date: iso },
            { preserveState: true, preserveScroll: true },
        );
    };

    const handleDateInput = (e: React.ChangeEvent<HTMLInputElement>) => {
        router.get(
            '/fitness/nutrition',
            { date: e.target.value },
            { preserveState: true, preserveScroll: true },
        );
    };

    // Search debounce
    useEffect(() => {
        if (!query || query.trim().length < 2) {
            setSearchResults([]);
            return;
        }
        const id = setTimeout(async () => {
            setSearching(true);
            try {
                const res = await fetch(
                    `/nutrition/foods/search?query=${encodeURIComponent(query)}`,
                    {
                        headers: { Accept: 'application/json' },
                    },
                );
                if (res.ok) {
                    const data = await res.json();
                    setSearchResults(data);
                }
            } catch {
                // ignore
            } finally {
                setSearching(false);
            }
        }, 300);
        return () => clearTimeout(id);
    }, [query]);

    const openDialog = (meal: string) => {
        setSelectedMeal(meal);
        form.setData({
            date: currentDate,
            meal_type: meal,
            food_id: '',
            quantity: 1,
        });
        setSelectedFood(null);
        setQuery('');
        setSearchResults([]);
        setShowCreateFood(false);
        setDialogOpen(true);
    };

    const handleSelectFood = (food: Food) => {
        setSelectedFood(food);
        form.setData('food_id', food.id);
        setQuery(food.name);
        setSearchResults([]);
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        form.post('/nutrition/logs/items', {
            preserveScroll: true,
            onSuccess: () => {
                setDialogOpen(false);
                setSelectedFood(null);
                setQuery('');
            },
        });
    };

    const handleCreateFood = (e: React.FormEvent) => {
        e.preventDefault();
        createFoodForm.post('/nutrition/foods', {
            preserveScroll: true,
            onSuccess: () => {
                // after creating, refetch search with name
                const name = createFoodForm.data.name;
                setQuery(name);
                setShowCreateFood(false);
                createFoodForm.reset();
                // trigger search again via query effect
            },
        });
    };

    const handleDelete = (id: number) => {
        if (!confirm(t('fitness.nutrition.confirmDelete'))) return;
        router.delete(`/nutrition/logs/items/${id}`, { preserveScroll: true });
    };

    const fetchMealSuggestion = async () => {
        setLoadingMealSuggestion(true);
        setMealSuggestionError('');
        try {
            const res = await fetch(`/ai/suggest-meal?date=${currentDate}`, {
                headers: { Accept: 'application/json' },
            });
            if (res.ok) {
                const data = await res.json();
                if (data.suggestion) {
                    setMealSuggestion(data.suggestion);
                } else {
                    setMealSuggestionError(
                        data.message || t('fitness.nutrition.couldNotGenerate'),
                    );
                }
            } else {
                setMealSuggestionError(t('fitness.nutrition.failedFetch'));
            }
        } catch {
            setMealSuggestionError(t('fitness.nutrition.networkError'));
        } finally {
            setLoadingMealSuggestion(false);
        }
    };

    // Totals
    const totals = useMemo(() => {
        let cal = 0,
            pro = 0,
            carb = 0,
            fat = 0;
        logs.forEach((l) => {
            l.items.forEach((it) => {
                cal += Number(it.calories_snapshot) || 0;
                pro += Number(it.protein_snapshot) || 0;
                carb += Number(it.carbs_snapshot) || 0;
                fat += Number(it.fats_snapshot) || 0;
            });
        });
        return { cal, pro, carb, fat };
    }, [logs]);

    const goals = { calories: 2400, protein: 180, carbs: 250, fats: 70 };
    const calPct = Math.min(
        100,
        Math.round((totals.cal / goals.calories) * 100),
    );
    const proPct = Math.min(
        100,
        Math.round((totals.pro / goals.protein) * 100),
    );
    const carbPct = Math.min(
        100,
        Math.round((totals.carb / goals.carbs) * 100),
    );
    const fatPct = Math.min(100, Math.round((totals.fat / goals.fats) * 100));

    const macroTotal = totals.pro + totals.carb + totals.fat;
    const proShare = macroTotal
        ? Math.round((totals.pro / macroTotal) * 100)
        : 0;
    const carbShare = macroTotal
        ? Math.round((totals.carb / macroTotal) * 100)
        : 0;
    const fatShare = macroTotal
        ? Math.round((totals.fat / macroTotal) * 100)
        : 0;

    // ring dasharray calc - simple proportional
    // For visual, we use strokeDasharray as share% * 100/100 approx 100 circumference
    // Use circles with dashoffset technique - simplify: one circle per macro stacked

    const mealTypes = [
        {
            id: 'breakfast',
            labelKey: 'fitness.nutrition.meal.breakfast' as TranslationKey,
            icon: 'bakery_dining',
            color: 'text-blue-400',
            bg: 'bg-blue-400/10',
            border: 'border-blue-400/20',
        },
        {
            id: 'lunch',
            labelKey: 'fitness.nutrition.meal.lunch' as TranslationKey,
            icon: 'restaurant',
            color: 'text-orange-400',
            bg: 'bg-orange-400/10',
            border: 'border-orange-400/20',
        },
        {
            id: 'dinner',
            labelKey: 'fitness.nutrition.meal.dinner' as TranslationKey,
            icon: 'dinner_dining',
            color: 'text-purple-400',
            bg: 'bg-purple-400/10',
            border: 'border-purple-400/20',
        },
        {
            id: 'snack',
            labelKey: 'fitness.nutrition.meal.snack' as TranslationKey,
            icon: 'icecream',
            color: 'text-yellow-400',
            bg: 'bg-yellow-400/10',
            border: 'border-yellow-400/20',
        },
    ] as const;

    const logsByMeal = useMemo(() => {
        const map: Record<string, MealLog | undefined> = {};
        logs.forEach((l) => {
            map[l.meal_type] = l;
        });
        return map;
    }, [logs]);

    const weightNum = user.weight ? Number(user.weight) : null;
    const heightNum = user.height ? Number(user.height) : null;
    const targetWeightNum = user.target_weight
        ? Number(user.target_weight)
        : null;
    const imcInfo = calcIMC(weightNum, heightNum);

    return (
        <>
            <Head title={t('fitness.nutrition.metaTitle')} />
            <div className="mx-auto max-w-7xl animate-in p-4 duration-700 fade-in slide-in-from-bottom-4 md:p-6 lg:p-8">
                <header className="mb-10 flex flex-col flex-wrap justify-between gap-6 md:flex-row md:items-end">
                    <div>
                        <h1 className="text-2xl leading-none font-black tracking-tight text-foreground md:text-4xl">
                            {t('fitness.nutrition.title')}
                        </h1>
                        <p className="mt-2 flex items-center gap-2 text-xs font-medium tracking-widest text-muted-foreground uppercase">
                            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary"></span>
                            {t('fitness.nutrition.subtitle')}
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                        <ModuleAiButton
                            module="nutrition"
                            className="min-h-[44px] w-full shrink-0 justify-center text-muted-foreground hover:text-primary sm:w-auto"
                        />
                        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card p-2 shadow-sm">
                            <button
                                type="button"
                                onClick={() => changeDate(-1)}
                                className="rounded-lg p-1 text-muted-foreground transition-colors hover:bg-background hover:text-foreground"
                                aria-label={t('fitness.nutrition.prevDay')}
                            >
                                <span className="material-symbols-outlined">
                                    chevron_left
                                </span>
                            </button>
                            <input
                                type="date"
                                value={currentDate}
                                onChange={handleDateInput}
                                className="cursor-pointer border-none bg-transparent p-0 text-sm font-bold text-foreground uppercase focus:ring-0"
                            />
                            <button
                                type="button"
                                onClick={() => changeDate(1)}
                                className="rounded-lg p-1 text-muted-foreground transition-colors hover:bg-background hover:text-foreground"
                                aria-label={t('fitness.nutrition.nextDay')}
                            >
                                <span className="material-symbols-outlined">
                                    chevron_right
                                </span>
                            </button>
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={() =>
                                    router.get('/fitness/nutrition', {
                                        date: new Date()
                                            .toISOString()
                                            .slice(0, 10),
                                    })
                                }
                                className="ml-2 text-xs"
                            >
                                {t('fitness.nutrition.today')}
                            </Button>
                        </div>
                    </div>
                </header>

                {/* Métricas corporales */}
                <div className="mb-8 flex flex-col items-start justify-between gap-4 rounded-2xl border border-border bg-card p-5 md:flex-row md:items-center">
                    <div className="flex items-center gap-4">
                        <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
                            <span className="material-symbols-outlined">
                                monitor_weight
                            </span>
                        </div>
                        <div>
                            <p className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                {t('fitness.nutrition.bodyMetrics')}
                            </p>
                            {weightNum && heightNum ? (
                                <div className="mt-1 flex items-baseline gap-3">
                                    <span className="text-sm font-bold text-foreground">
                                        {weightNum} kg
                                    </span>
                                    <span className="text-muted-foreground">
                                        ·
                                    </span>
                                    <span className="text-sm font-bold text-foreground">
                                        {heightNum} cm
                                    </span>
                                    {targetWeightNum && (
                                        <>
                                            <span className="text-muted-foreground">
                                                →
                                            </span>
                                            <span className="text-sm font-bold text-primary">
                                                {t(
                                                    'fitness.nutrition.targetWeight',
                                                    { weight: targetWeightNum },
                                                )}
                                            </span>
                                        </>
                                    )}
                                </div>
                            ) : (
                                <p className="mt-1 text-sm text-muted-foreground">
                                    {t(
                                        'fitness.nutrition.completeProfilePrefix',
                                    )}{' '}
                                    <a
                                        href="/settings/profile"
                                        className="text-primary underline"
                                    >
                                        {t('fitness.nutrition.profile')}
                                    </a>
                                </p>
                            )}
                        </div>
                    </div>
                    {imcInfo.imc !== null ? (
                        <div className="flex items-center gap-6">
                            <div className="text-right">
                                <p className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('fitness.nutrition.imc')}
                                </p>
                                <p className="text-2xl font-black text-foreground">
                                    {imcInfo.imc.toFixed(1)}
                                </p>
                                <p
                                    className={`text-xs font-bold ${imcInfo.color}`}
                                >
                                    {imcInfo.labelKey
                                        ? t(imcInfo.labelKey)
                                        : '—'}
                                </p>
                            </div>
                            <div className="hidden h-12 w-px bg-border sm:block" />
                            <div className="max-w-[160px] text-xs text-muted-foreground">
                                {imcInfo.labelKey &&
                                IMC_ADVICE_KEYS[imcInfo.labelKey]
                                    ? t(IMC_ADVICE_KEYS[imcInfo.labelKey])
                                    : ''}
                            </div>
                        </div>
                    ) : null}
                </div>

                <div className="mb-10 grid grid-cols-2 gap-4 md:grid-cols-4">
                    {[
                        {
                            label: t('fitness.nutrition.calories'),
                            val: `${totals.cal.toLocaleString(dateLocale)}`,
                            goal: `/ ${goals.calories.toLocaleString(dateLocale)}`,
                            progress: calPct,
                            color: 'bg-primary',
                        },
                        {
                            label: t('fitness.nutrition.protein'),
                            val: `${Math.round(totals.pro)}g`,
                            goal: `/ ${goals.protein}g`,
                            progress: proPct,
                            color: 'bg-blue-500',
                        },
                        {
                            label: t('fitness.nutrition.carbs'),
                            val: `${Math.round(totals.carb)}g`,
                            goal: `/ ${goals.carbs}g`,
                            progress: carbPct,
                            color: 'bg-orange-500',
                        },
                        {
                            label: t('fitness.nutrition.fats'),
                            val: `${Math.round(totals.fat)}g`,
                            goal: `/ ${goals.fats}g`,
                            progress: fatPct,
                            color: 'bg-yellow-500',
                        },
                    ].map((card, i) => (
                        <div
                            key={i}
                            className="rounded-2xl border border-border bg-card p-5 shadow-lg"
                        >
                            <span className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                {card.label}
                            </span>
                            <div className="mt-2 flex items-baseline gap-1.5">
                                <span className="text-2xl font-black text-foreground">
                                    {card.val}
                                </span>
                                <span className="text-[10px] font-bold text-muted-foreground">
                                    {card.goal}
                                </span>
                            </div>
                            <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-background">
                                <div
                                    className={`${card.color} h-full transition-all duration-1000`}
                                    style={{ width: `${card.progress}%` }}
                                ></div>
                            </div>
                        </div>
                    ))}
                </div>

                <div className="mb-8 flex flex-col items-center gap-8 rounded-2xl border border-border bg-card p-6 md:flex-row">
                    <div className="relative size-40 shrink-0">
                        <svg viewBox="0 0 36 36" className="size-40 -rotate-90">
                            <circle
                                cx="18"
                                cy="18"
                                r="16"
                                fill="none"
                                stroke="var(--background)"
                                strokeWidth="4"
                            />
                            {macroTotal > 0 ? (
                                <>
                                    <circle
                                        cx="18"
                                        cy="18"
                                        r="16"
                                        fill="none"
                                        stroke="var(--primary)"
                                        strokeWidth="4"
                                        strokeDasharray={`${proShare} ${100 - proShare}`}
                                        strokeLinecap="round"
                                    />
                                    <circle
                                        cx="18"
                                        cy="18"
                                        r="16"
                                        fill="none"
                                        stroke="#3b82f6"
                                        strokeWidth="4"
                                        strokeDasharray={`${carbShare} ${100 - carbShare}`}
                                        strokeDashoffset={`-${proShare}`}
                                        strokeLinecap="round"
                                    />
                                    <circle
                                        cx="18"
                                        cy="18"
                                        r="16"
                                        fill="none"
                                        stroke="#eab308"
                                        strokeWidth="4"
                                        strokeDasharray={`${fatShare} ${100 - fatShare}`}
                                        strokeDashoffset={`-${proShare + carbShare}`}
                                        strokeLinecap="round"
                                    />
                                </>
                            ) : (
                                <circle
                                    cx="18"
                                    cy="18"
                                    r="16"
                                    fill="none"
                                    stroke="var(--muted)"
                                    strokeWidth="4"
                                    strokeDasharray="0 100"
                                />
                            )}
                        </svg>
                        <div className="absolute inset-0 flex flex-col items-center justify-center">
                            <span className="text-2xl font-black text-foreground">
                                {totals.cal.toLocaleString(dateLocale)}
                            </span>
                            <span className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                kcal
                            </span>
                        </div>
                    </div>
                    <div className="grid w-full flex-1 grid-cols-3 gap-4">
                        {[
                            {
                                label: t('fitness.nutrition.protein'),
                                val: `${proShare}%`,
                                color: 'bg-primary',
                                dot: 'bg-primary',
                                grams: `${Math.round(totals.pro)}g`,
                            },
                            {
                                label: t('fitness.nutrition.carbs'),
                                val: `${carbShare}%`,
                                color: 'bg-blue-500',
                                dot: 'bg-blue-500',
                                grams: `${Math.round(totals.carb)}g`,
                            },
                            {
                                label: t('fitness.nutrition.fats'),
                                val: `${fatShare}%`,
                                color: 'bg-yellow-500',
                                dot: 'bg-yellow-500',
                                grams: `${Math.round(totals.fat)}g`,
                            },
                        ].map((m) => (
                            <div
                                key={m.label}
                                className="flex flex-col gap-2 rounded-xl border border-border bg-background p-4"
                            >
                                <div className="flex items-center gap-2">
                                    <span
                                        className={`h-2 w-2 rounded-full ${m.dot}`}
                                    ></span>
                                    <span className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                        {m.label}
                                    </span>
                                </div>
                                <span className="text-xl font-black text-foreground">
                                    {m.val}
                                </span>
                                <span className="text-[10px] font-bold text-muted-foreground">
                                    {m.grams}
                                </span>
                                <div className="h-1.5 w-full overflow-hidden rounded-full bg-card">
                                    <div
                                        className={`${m.color} h-full`}
                                        style={{ width: m.val }}
                                    ></div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* AI Meal Assistant */}
                <div className="mb-8 rounded-2xl border border-border bg-card p-6">
                    <div className="mb-4 flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
                            <span className="material-symbols-outlined">
                                auto_awesome
                            </span>
                        </div>
                        <div>
                            <h3 className="text-lg font-black text-foreground">
                                {t('fitness.nutrition.aiTitle')}
                            </h3>
                            <p className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                {t('fitness.nutrition.aiSubtitle')}
                            </p>
                        </div>
                    </div>

                    {!aiEnabled ? (
                        <div className="rounded-xl border border-border bg-background p-4 text-center">
                            <span className="material-symbols-outlined mb-2 block text-3xl text-muted-foreground">
                                settings
                            </span>
                            <p className="text-sm text-muted-foreground">
                                {t('fitness.nutrition.aiNotConfigured')}{' '}
                                <a
                                    href="/settings/profile"
                                    className="text-primary underline"
                                >
                                    {t('fitness.nutrition.settings')}
                                </a>
                                .
                            </p>
                        </div>
                    ) : (
                        <>
                            <div className="mb-4 grid grid-cols-4 gap-3">
                                {[
                                    {
                                        label: t(
                                            'fitness.nutrition.remainingCalories',
                                        ),
                                        val: `${Math.max(0, goals.calories - totals.cal)}`,
                                        unit: t('fitness.nutrition.kcal'),
                                        color: 'text-primary',
                                    },
                                    {
                                        label: t(
                                            'fitness.nutrition.remainingProtein',
                                        ),
                                        val: `${Math.max(0, goals.protein - Math.round(totals.pro))}`,
                                        unit: 'g',
                                        color: 'text-blue-400',
                                    },
                                    {
                                        label: t(
                                            'fitness.nutrition.remainingCarbs',
                                        ),
                                        val: `${Math.max(0, goals.carbs - Math.round(totals.carb))}`,
                                        unit: 'g',
                                        color: 'text-orange-400',
                                    },
                                    {
                                        label: t(
                                            'fitness.nutrition.remainingFats',
                                        ),
                                        val: `${Math.max(0, goals.fats - Math.round(totals.fat))}`,
                                        unit: 'g',
                                        color: 'text-yellow-400',
                                    },
                                ].map((r) => (
                                    <div
                                        key={r.label}
                                        className="rounded-xl border border-border bg-background p-3 text-center"
                                    >
                                        <p className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                            {r.label}
                                        </p>
                                        <p
                                            className={`mt-1 text-xl font-black ${r.color}`}
                                        >
                                            {r.val}
                                            <span className="text-xs">
                                                {r.unit}
                                            </span>
                                        </p>
                                    </div>
                                ))}
                            </div>

                            {!mealSuggestion && !mealSuggestionError && (
                                <button
                                    type="button"
                                    onClick={fetchMealSuggestion}
                                    disabled={loadingMealSuggestion}
                                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-primary/20 bg-primary/10 py-3 text-sm font-black text-primary transition-all hover:bg-primary/20"
                                >
                                    {loadingMealSuggestion ? (
                                        <>
                                            <span className="material-symbols-outlined animate-spin">
                                                progress_activity
                                            </span>
                                            {t(
                                                'fitness.nutrition.analyzingMacros',
                                            )}
                                        </>
                                    ) : (
                                        <>
                                            <span className="material-symbols-outlined">
                                                restaurant
                                            </span>
                                            {t('fitness.nutrition.suggestMeal')}
                                        </>
                                    )}
                                </button>
                            )}

                            {mealSuggestionError && (
                                <div className="rounded-xl border border-destructive/20 bg-destructive/10 p-4 text-center">
                                    <p className="text-sm text-destructive">
                                        {mealSuggestionError}
                                    </p>
                                    <button
                                        type="button"
                                        onClick={fetchMealSuggestion}
                                        className="mt-2 text-xs font-bold text-primary hover:underline"
                                    >
                                        {t('fitness.nutrition.tryAgain')}
                                    </button>
                                </div>
                            )}

                            {mealSuggestion && (
                                <div className="rounded-xl border border-primary/20 bg-background p-5">
                                    <div className="mb-3 flex items-center justify-between">
                                        <h4 className="text-lg font-black text-foreground">
                                            {mealSuggestion.name}
                                        </h4>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setMealSuggestion(null)
                                            }
                                            className="text-xs text-muted-foreground hover:text-foreground"
                                        >
                                            {t('fitness.nutrition.clear')}
                                        </button>
                                    </div>
                                    <div className="mb-3 grid grid-cols-4 gap-3">
                                        <div className="text-center">
                                            <p className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                                {t(
                                                    'fitness.nutrition.calories',
                                                )}
                                            </p>
                                            <p className="text-lg font-black text-primary">
                                                {mealSuggestion.calories} kcal
                                            </p>
                                        </div>
                                        <div className="text-center">
                                            <p className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                                {t('fitness.nutrition.protein')}
                                            </p>
                                            <p className="text-lg font-black text-blue-400">
                                                {mealSuggestion.protein}g
                                            </p>
                                        </div>
                                        <div className="text-center">
                                            <p className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                                {t('fitness.nutrition.carbs')}
                                            </p>
                                            <p className="text-lg font-black text-orange-400">
                                                {mealSuggestion.carbs}g
                                            </p>
                                        </div>
                                        <div className="text-center">
                                            <p className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                                {t('fitness.nutrition.fats')}
                                            </p>
                                            <p className="text-lg font-black text-yellow-400">
                                                {mealSuggestion.fats}g
                                            </p>
                                        </div>
                                    </div>
                                    <p className="text-sm text-muted-foreground">
                                        {mealSuggestion.reason}
                                    </p>
                                    <button
                                        type="button"
                                        onClick={fetchMealSuggestion}
                                        className="mt-3 text-xs font-bold text-primary hover:underline"
                                    >
                                        {t(
                                            'fitness.nutrition.anotherSuggestion',
                                        )}
                                    </button>
                                </div>
                            )}
                        </>
                    )}
                </div>

                <div className="space-y-6">
                    {mealTypes.map((meal) => {
                        const log = logsByMeal[meal.id];
                        const items = log?.items ?? [];
                        const mealCal = items.reduce(
                            (a, b) => a + Number(b.calories_snapshot),
                            0,
                        );
                        const mealPro = items.reduce(
                            (a, b) => a + Number(b.protein_snapshot),
                            0,
                        );
                        const mealLabel = t(meal.labelKey);
                        return (
                            <section
                                key={meal.id}
                                className="overflow-hidden rounded-2xl border border-border bg-card shadow-xl"
                            >
                                <div className="group flex items-center justify-between border-b border-border bg-white/[0.02] p-4">
                                    <div className="flex items-center gap-4">
                                        <div
                                            className={`${meal.bg} ${meal.color} ${meal.border} rounded-xl border p-2.5 transition-transform group-hover:scale-110`}
                                        >
                                            <span className="material-symbols-outlined text-[24px]">
                                                {meal.icon}
                                            </span>
                                        </div>
                                        <div>
                                            <h2 className="text-lg leading-tight font-black text-foreground capitalize">
                                                {mealLabel}
                                            </h2>
                                            <p className="text-[10px] font-bold tracking-tighter text-muted-foreground uppercase">
                                                {items.length
                                                    ? t(
                                                          'fitness.nutrition.mealSummary',
                                                          {
                                                              count: items.length,
                                                              calories: mealCal,
                                                              protein:
                                                                  Math.round(
                                                                      mealPro,
                                                                  ),
                                                          },
                                                      )
                                                    : t(
                                                          'fitness.nutrition.recommended',
                                                      )}
                                            </p>
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => openDialog(meal.id)}
                                        className="flex items-center gap-2 rounded-xl border border-transparent px-4 py-2 text-xs font-bold tracking-widest text-primary uppercase transition-all hover:border-primary/20 hover:bg-foreground/5 hover:text-primary"
                                    >
                                        <span className="material-symbols-outlined text-[20px]">
                                            add_circle
                                        </span>
                                        {t('fitness.nutrition.addFood')}
                                    </button>
                                </div>
                                {items.length ? (
                                    <div className="divide-y divide-border">
                                        {items.map((it) => (
                                            <div
                                                key={it.id}
                                                className="flex items-center justify-between gap-4 p-4 transition-colors hover:bg-white/[0.02]"
                                            >
                                                <div className="min-w-0">
                                                    <p className="truncate font-bold text-foreground">
                                                        {it.food.name}
                                                    </p>
                                                    {it.food.brand && (
                                                        <p className="text-xs text-muted-foreground">
                                                            {it.food.brand}
                                                        </p>
                                                    )}
                                                    <p className="mt-1 text-[11px] text-muted-foreground">
                                                        {Number(it.quantity)} ×{' '}
                                                        {it.food.serving_size
                                                            ? `${it.food.serving_size}${it.food.serving_unit ?? 'g'}`
                                                            : t(
                                                                  'fitness.nutrition.serving',
                                                              )}{' '}
                                                        · {it.food.calories}{' '}
                                                        kcal
                                                    </p>
                                                </div>
                                                <div className="flex shrink-0 items-center gap-4">
                                                    <div className="text-right">
                                                        <p className="text-sm font-black text-foreground">
                                                            {Number(
                                                                it.calories_snapshot,
                                                            )}{' '}
                                                            kcal
                                                        </p>
                                                        <p className="text-[10px] text-muted-foreground">
                                                            {t(
                                                                'fitness.nutrition.macroBreakdown',
                                                                {
                                                                    protein:
                                                                        Number(
                                                                            it.protein_snapshot,
                                                                        ).toFixed(
                                                                            1,
                                                                        ),
                                                                    carbs: Number(
                                                                        it.carbs_snapshot,
                                                                    ).toFixed(
                                                                        1,
                                                                    ),
                                                                    fats: Number(
                                                                        it.fats_snapshot,
                                                                    ).toFixed(
                                                                        1,
                                                                    ),
                                                                },
                                                            )}
                                                        </p>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            handleDelete(it.id)
                                                        }
                                                        className="flex h-8 w-8 items-center justify-center rounded-lg bg-destructive/10 text-destructive transition-colors hover:bg-destructive/20"
                                                        aria-label={t(
                                                            'fitness.nutrition.deleteAria',
                                                        )}
                                                    >
                                                        <span className="material-symbols-outlined text-[18px]">
                                                            delete
                                                        </span>
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                        <div className="flex justify-between bg-background/50 p-3 text-xs font-bold tracking-widest text-muted-foreground uppercase">
                                            <span>
                                                {t(
                                                    'fitness.nutrition.totalMeal',
                                                    { meal: mealLabel },
                                                )}
                                            </span>
                                            <span className="text-foreground">
                                                {mealCal} kcal
                                            </span>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="flex flex-col items-center justify-center p-10 text-center opacity-60">
                                        <span className="material-symbols-outlined mb-3 text-5xl text-muted-foreground/50">
                                            no_food
                                        </span>
                                        <p className="text-xs font-black tracking-widest text-muted-foreground uppercase">
                                            {t('fitness.nutrition.noFoods')}
                                        </p>
                                        <button
                                            type="button"
                                            onClick={() => openDialog(meal.id)}
                                            className="mt-3 text-xs font-bold tracking-widest text-primary uppercase hover:underline"
                                        >
                                            {t('fitness.nutrition.addFirst')}
                                        </button>
                                    </div>
                                )}
                            </section>
                        );
                    })}
                </div>
            </div>

            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogContent className="max-w-lg border-border bg-card text-foreground">
                    <DialogHeader>
                        <DialogTitle className="text-foreground">
                            {t('fitness.nutrition.dialogTitle', {
                                meal: MEAL_KEYS[selectedMeal]
                                    ? t(MEAL_KEYS[selectedMeal])
                                    : selectedMeal,
                            })}
                        </DialogTitle>
                        <DialogDescription className="text-muted-foreground">
                            {t('fitness.nutrition.dialogDesc', {
                                date: currentDate,
                            })}
                        </DialogDescription>
                    </DialogHeader>

                    {!showCreateFood ? (
                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div className="grid gap-2">
                                <Label htmlFor="food-search">
                                    {t('fitness.nutrition.searchFood')}
                                </Label>
                                <div className="relative">
                                    <Input
                                        id="food-search"
                                        placeholder={t(
                                            'fitness.nutrition.searchPlaceholder',
                                        )}
                                        value={query}
                                        onChange={(e) => {
                                            setQuery(e.target.value);
                                            if (
                                                selectedFood &&
                                                e.target.value !==
                                                    selectedFood.name
                                            ) {
                                                setSelectedFood(null);
                                                form.setData('food_id', '');
                                            }
                                        }}
                                        className="border-border bg-background"
                                        autoComplete="off"
                                    />
                                    {searching && (
                                        <span className="absolute top-2.5 right-3 text-xs text-muted-foreground">
                                            {t('fitness.nutrition.searching')}
                                        </span>
                                    )}
                                </div>
                                {query.length >= 2 && !selectedFood && (
                                    <div className="max-h-56 divide-y divide-border overflow-auto rounded-lg border border-border bg-background">
                                        {searchResults.length ? (
                                            searchResults.map((f) => (
                                                <button
                                                    key={f.id}
                                                    type="button"
                                                    onClick={() =>
                                                        handleSelectFood(f)
                                                    }
                                                    className="flex w-full justify-between gap-2 p-3 text-left transition-colors hover:bg-card"
                                                >
                                                    <div>
                                                        <p className="text-sm font-bold text-foreground">
                                                            {f.name}
                                                        </p>
                                                        {f.brand && (
                                                            <p className="text-xs text-muted-foreground">
                                                                {f.brand}
                                                            </p>
                                                        )}
                                                        <p className="text-[11px] text-muted-foreground">
                                                            {f.calories} kcal ·{' '}
                                                            {t(
                                                                'fitness.nutrition.macroCompact',
                                                                {
                                                                    protein:
                                                                        f.protein,
                                                                    carbs: f.carbs,
                                                                    fats: f.fats,
                                                                },
                                                            )}{' '}
                                                            {f.serving_size
                                                                ? `· ${f.serving_size}${f.serving_unit ?? 'g'}`
                                                                : ''}
                                                        </p>
                                                    </div>
                                                    <span className="material-symbols-outlined text-primary">
                                                        add_circle
                                                    </span>
                                                </button>
                                            ))
                                        ) : !searching ? (
                                            <div className="p-4 text-center">
                                                <p className="text-sm text-muted-foreground">
                                                    {t(
                                                        'fitness.nutrition.noResults',
                                                        { query },
                                                    )}
                                                </p>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        createFoodForm.setData(
                                                            'name',
                                                            query,
                                                        );
                                                        setShowCreateFood(true);
                                                    }}
                                                    className="mt-2 text-xs font-bold text-primary hover:underline"
                                                >
                                                    {t(
                                                        'fitness.nutrition.createAsFood',
                                                        { query },
                                                    )}
                                                </button>
                                            </div>
                                        ) : null}
                                    </div>
                                )}
                                {selectedFood && (
                                    <div className="flex items-center justify-between rounded-lg border border-primary/20 bg-background p-3">
                                        <div>
                                            <p className="flex items-center gap-2 text-sm font-bold text-foreground">
                                                {selectedFood.name}
                                                <span className="rounded bg-primary px-1.5 py-0.5 text-[10px] font-black text-primary-foreground">
                                                    {t(
                                                        'fitness.nutrition.selected',
                                                    )}
                                                </span>
                                            </p>
                                            <p className="text-xs text-muted-foreground">
                                                {selectedFood.calories} kcal ·{' '}
                                                {t(
                                                    'fitness.nutrition.macroCompact',
                                                    {
                                                        protein:
                                                            selectedFood.protein,
                                                        carbs: selectedFood.carbs,
                                                        fats: selectedFood.fats,
                                                    },
                                                )}
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setSelectedFood(null);
                                                form.setData('food_id', '');
                                                setQuery('');
                                            }}
                                            className="text-xs text-muted-foreground hover:text-foreground"
                                        >
                                            {t('fitness.nutrition.change')}
                                        </button>
                                    </div>
                                )}
                                <button
                                    type="button"
                                    onClick={() => setShowCreateFood(true)}
                                    className="text-left text-xs text-primary hover:underline"
                                >
                                    {t('fitness.nutrition.notFound')}
                                </button>
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="quantity">
                                    {t('fitness.nutrition.quantityLabel')}
                                </Label>
                                <Input
                                    id="quantity"
                                    type="number"
                                    step="0.1"
                                    min="0.1"
                                    value={form.data.quantity}
                                    onChange={(e) =>
                                        form.setData(
                                            'quantity',
                                            parseFloat(e.target.value) || 0,
                                        )
                                    }
                                    className="border-border bg-background"
                                    required
                                />
                                {selectedFood && (
                                    <p className="text-xs text-muted-foreground">
                                        {t('fitness.nutrition.approxMacros', {
                                            calories: Math.round(
                                                Number(selectedFood.calories) *
                                                    form.data.quantity,
                                            ),
                                            protein: (
                                                Number(selectedFood.protein) *
                                                form.data.quantity
                                            ).toFixed(1),
                                        })}
                                    </p>
                                )}
                            </div>

                            {form.errors.food_id && (
                                <p className="text-sm text-destructive">
                                    {form.errors.food_id}
                                </p>
                            )}
                            {form.errors.quantity && (
                                <p className="text-sm text-destructive">
                                    {form.errors.quantity}
                                </p>
                            )}

                            <div className="flex justify-end gap-2 pt-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => setDialogOpen(false)}
                                >
                                    {t('common.cancel')}
                                </Button>
                                <Button
                                    type="submit"
                                    disabled={
                                        !form.data.food_id || form.processing
                                    }
                                    className="bg-primary hover:bg-primary/90"
                                >
                                    {form.processing
                                        ? t('fitness.nutrition.saving')
                                        : t('fitness.nutrition.add')}
                                </Button>
                            </div>
                        </form>
                    ) : (
                        <form onSubmit={handleCreateFood} className="space-y-4">
                            <div className="grid gap-2">
                                <Label htmlFor="new-name">
                                    {t('fitness.nutrition.newName')}
                                </Label>
                                <Input
                                    id="new-name"
                                    value={createFoodForm.data.name}
                                    onChange={(e) =>
                                        createFoodForm.setData(
                                            'name',
                                            e.target.value,
                                        )
                                    }
                                    placeholder={t(
                                        'fitness.nutrition.newNamePlaceholder',
                                    )}
                                    className="border-border bg-background"
                                    required
                                />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="new-brand">
                                    {t('fitness.nutrition.brand')}
                                </Label>
                                <Input
                                    id="new-brand"
                                    value={createFoodForm.data.brand}
                                    onChange={(e) =>
                                        createFoodForm.setData(
                                            'brand',
                                            e.target.value,
                                        )
                                    }
                                    placeholder={t(
                                        'fitness.nutrition.optional',
                                    )}
                                    className="border-border bg-background"
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div className="grid gap-2">
                                    <Label htmlFor="new-cal">
                                        {t('fitness.nutrition.caloriesLabel')}
                                    </Label>
                                    <Input
                                        id="new-cal"
                                        type="number"
                                        min="0"
                                        value={createFoodForm.data.calories}
                                        onChange={(e) =>
                                            createFoodForm.setData(
                                                'calories',
                                                e.target.value,
                                            )
                                        }
                                        className="border-border bg-background"
                                        required
                                    />
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="new-serv">
                                        {t('fitness.nutrition.servingLabel')}
                                    </Label>
                                    <Input
                                        id="new-serv"
                                        type="number"
                                        min="0"
                                        step="0.1"
                                        value={createFoodForm.data.serving_size}
                                        onChange={(e) =>
                                            createFoodForm.setData(
                                                'serving_size',
                                                e.target.value,
                                            )
                                        }
                                        className="border-border bg-background"
                                    />
                                </div>
                            </div>
                            <div className="grid grid-cols-3 gap-3">
                                <div className="grid gap-2">
                                    <Label htmlFor="new-pro">
                                        {t('fitness.nutrition.proteinLabel')}
                                    </Label>
                                    <Input
                                        id="new-pro"
                                        type="number"
                                        min="0"
                                        step="0.1"
                                        value={createFoodForm.data.protein}
                                        onChange={(e) =>
                                            createFoodForm.setData(
                                                'protein',
                                                e.target.value,
                                            )
                                        }
                                        className="border-border bg-background"
                                        required
                                    />
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="new-carb">
                                        {t('fitness.nutrition.carbsLabel')}
                                    </Label>
                                    <Input
                                        id="new-carb"
                                        type="number"
                                        min="0"
                                        step="0.1"
                                        value={createFoodForm.data.carbs}
                                        onChange={(e) =>
                                            createFoodForm.setData(
                                                'carbs',
                                                e.target.value,
                                            )
                                        }
                                        className="border-border bg-background"
                                        required
                                    />
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="new-fat">
                                        {t('fitness.nutrition.fatsLabel')}
                                    </Label>
                                    <Input
                                        id="new-fat"
                                        type="number"
                                        min="0"
                                        step="0.1"
                                        value={createFoodForm.data.fats}
                                        onChange={(e) =>
                                            createFoodForm.setData(
                                                'fats',
                                                e.target.value,
                                            )
                                        }
                                        className="border-border bg-background"
                                        required
                                    />
                                </div>
                            </div>
                            {Object.entries(createFoodForm.errors).map(
                                ([k, v]) => (
                                    <p
                                        key={k}
                                        className="text-sm text-destructive"
                                    >
                                        {v as string}
                                    </p>
                                ),
                            )}
                            <div className="flex justify-between gap-2 pt-2">
                                <Button
                                    type="button"
                                    variant="ghost"
                                    onClick={() => setShowCreateFood(false)}
                                >
                                    {t('fitness.nutrition.backToSearch')}
                                </Button>
                                <div className="flex gap-2">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => setShowCreateFood(false)}
                                    >
                                        {t('common.cancel')}
                                    </Button>
                                    <Button
                                        type="submit"
                                        disabled={createFoodForm.processing}
                                        className="bg-primary hover:bg-primary/90"
                                    >
                                        {createFoodForm.processing
                                            ? t('fitness.nutrition.creating')
                                            : t('fitness.nutrition.createFood')}
                                    </Button>
                                </div>
                            </div>
                        </form>
                    )}
                </DialogContent>
            </Dialog>
        </>
    );
}
