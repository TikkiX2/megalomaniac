import { Head, usePage, Link } from '@inertiajs/react';
import TodayPanel from '@/components/today/TodayPanel';
import { useTranslation } from '@/lib/i18n';
import type { SharedData } from '@/types';
import type { DayPayload, RoutinePayload } from '@/types/today';

interface Props {
    workoutCount: number;
    recentWorkouts: any[];
    caloriesToday: number;
    macrosToday?: { protein: number; carbs: number; fats: number };
    goals?: { calories: number; protein: number; carbs: number; fats: number };
    lowStockSupplements: any[];
    date: string;
    day: DayPayload | null;
    routine: RoutinePayload | null;
}

export default function Dashboard({
    workoutCount,
    recentWorkouts,
    caloriesToday,
    macrosToday,
    goals,
    lowStockSupplements,
    date,
    day,
    routine,
}: Props) {
    const { t, locale } = useTranslation();
    const dateLocale = locale === 'en' ? 'en-US' : 'es-ES';
    const { auth } = usePage<SharedData>().props;

    const calorieGoal = goals?.calories ?? 2400;
    const proteinGoal = goals?.protein ?? 180;
    const carbsGoal = goals?.carbs ?? 250;
    const fatsGoal = goals?.fats ?? 70;

    const proteinToday = Math.round(macrosToday?.protein ?? 0);
    const carbsToday = Math.round(macrosToday?.carbs ?? 0);
    const fatsToday = Math.round(macrosToday?.fats ?? 0);

    const caloriesRemaining = Math.max(0, calorieGoal - caloriesToday);
    const calorieProgress = Math.min(
        100,
        Math.round((caloriesToday / calorieGoal) * 100),
    );
    const proteinProgress = Math.min(
        100,
        Math.round((proteinToday / proteinGoal) * 100),
    );
    const carbsProgress = Math.min(
        100,
        Math.round((carbsToday / carbsGoal) * 100),
    );
    const fatsProgress = Math.min(
        100,
        Math.round((fatsToday / fatsGoal) * 100),
    );

    const todayEs = new Date(`${date}T00:00:00`).toLocaleDateString(
        dateLocale,
        { weekday: 'long', month: 'short', day: 'numeric' },
    );

    return (
        <>
            <Head title={t('fitness.dashboard.metaTitle')} />
            <div className="mx-auto flex w-full max-w-7xl animate-in flex-col gap-8 p-4 duration-700 fade-in md:p-6 lg:p-8">
                <div className="flex flex-col flex-wrap justify-between gap-4 md:flex-row md:items-end">
                    <div>
                        <h2 className="text-2xl font-black tracking-tight text-foreground md:text-4xl">
                            {t('fitness.dashboard.welcome', {
                                name: auth.user.name.split(' ')[0],
                            })}
                        </h2>
                        <p className="mt-1 text-base font-medium text-muted-foreground">
                            {t('fitness.dashboard.todayIs', { date: todayEs })}
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-3">
                        <Link
                            href="/fitness/nutrition"
                            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-border bg-muted px-4 py-2 text-sm font-bold text-foreground transition hover:bg-foreground/10 active:scale-95 sm:w-auto"
                        >
                            <span className="material-symbols-outlined text-[20px]">
                                add
                            </span>
                            {t('fitness.dashboard.logFood')}
                        </Link>
                        <Link
                            href="/fitness/gym"
                            className="glow-primary-lg flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-primary px-5 py-2 text-sm font-black text-primary-foreground transition hover:bg-primary/90 active:scale-95 sm:w-auto"
                        >
                            <span
                                className="material-symbols-outlined font-bold"
                                style={{ fontSize: '20px' }}
                            >
                                bolt
                            </span>
                            {t('fitness.dashboard.quickStart')}
                        </Link>
                    </div>
                </div>

                <TodayPanel date={date} day={day} routine={routine} />

                <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">
                    <div className="group relative overflow-hidden rounded-2xl border border-border bg-card p-6 shadow-xl md:col-span-2">
                        <div className="absolute -top-12 -right-12 h-40 w-40 rounded-full bg-primary/5 blur-3xl transition-colors duration-500 group-hover:bg-primary/10"></div>
                        <div className="relative z-10 flex items-start justify-between">
                            <div className="flex flex-col gap-1">
                                <span className="flex items-center gap-2 text-xs font-bold tracking-widest text-muted-foreground uppercase">
                                    <span className="material-symbols-outlined fill-1 text-[18px] text-primary">
                                        local_fire_department
                                    </span>
                                    {t('fitness.dashboard.caloriesRemaining')}
                                </span>
                                <div className="mt-1 flex items-baseline gap-2">
                                    <span className="text-4xl font-black text-foreground tabular-nums md:text-5xl">
                                        {caloriesRemaining.toLocaleString(
                                            dateLocale,
                                        )}
                                    </span>
                                    <span className="text-sm font-bold text-muted-foreground">
                                        kcal
                                    </span>
                                </div>
                            </div>
                            <div className="flex flex-col gap-1 text-right">
                                <span className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                                    {t('fitness.dashboard.dailyGoal')}
                                </span>
                                <span className="text-sm font-black text-foreground">
                                    {calorieGoal.toLocaleString(dateLocale)}
                                </span>
                            </div>
                        </div>
                        <div className="relative z-10 mt-8 flex flex-col gap-3">
                            <div className="flex justify-between text-[11px] font-black tracking-wider text-muted-foreground uppercase">
                                <span>
                                    {t('fitness.dashboard.dayProgress')}
                                </span>
                                <span className="text-foreground">
                                    {calorieProgress}%
                                </span>
                            </div>
                            <div className="h-3 w-full overflow-hidden rounded-full bg-background p-[2px]">
                                <div
                                    className="glow-primary h-full rounded-full bg-gradient-to-r from-primary to-rose-300 transition-all duration-1000 ease-out"
                                    style={{ width: `${calorieProgress}%` }}
                                ></div>
                            </div>
                        </div>
                    </div>

                    <div className="flex flex-col gap-4 md:col-span-2 md:flex-row lg:col-span-2">
                        <div className="relative flex flex-1 flex-col justify-between overflow-hidden rounded-2xl border border-border bg-card p-6 shadow-lg">
                            <div className="absolute -right-10 -bottom-10 h-24 w-24 rounded-full bg-indigo-500/5 blur-2xl"></div>
                            <div className="relative z-10 flex items-center justify-between">
                                <span className="text-[11px] font-bold tracking-widest text-muted-foreground uppercase">
                                    {t('fitness.dashboard.protein')}
                                </span>
                                <span className="text-[11px] font-black text-indigo-400">
                                    {proteinToday} / {proteinGoal}g
                                </span>
                            </div>
                            <div className="relative z-10 mt-4 flex items-baseline gap-2">
                                <div className="text-3xl font-black text-foreground">
                                    {proteinProgress}%
                                </div>
                                <span
                                    className={`text-[10px] font-bold tracking-tighter uppercase ${proteinProgress >= 100 ? 'text-primary' : proteinProgress >= 70 ? 'text-primary' : 'text-yellow-400'}`}
                                >
                                    {proteinProgress >= 100
                                        ? t(
                                              'fitness.dashboard.status.completed',
                                          )
                                        : proteinProgress >= 70
                                          ? t(
                                                'fitness.dashboard.status.onTrack',
                                            )
                                          : t('fitness.dashboard.status.low')}
                                </span>
                            </div>
                            <div className="relative z-10 mt-4 h-1.5 w-full overflow-hidden rounded-full bg-background">
                                <div
                                    className="h-full rounded-full bg-indigo-500 shadow-[0_0_8px_rgba(99,102,241,0.4)]"
                                    style={{ width: `${proteinProgress}%` }}
                                ></div>
                            </div>
                        </div>
                        <div className="relative flex flex-1 flex-col justify-between overflow-hidden rounded-2xl border border-border bg-card p-6 shadow-lg">
                            <div className="absolute -right-10 -bottom-10 h-24 w-24 rounded-full bg-sky-500/5 blur-2xl"></div>
                            <div className="relative z-10 flex items-center justify-between">
                                <span className="text-[11px] font-bold tracking-widest text-muted-foreground uppercase">
                                    {t('fitness.dashboard.carbs')}
                                </span>
                                <span className="text-[11px] font-black text-sky-400">
                                    {carbsToday} / {carbsGoal}g
                                </span>
                            </div>
                            <div className="relative z-10 mt-4 flex items-baseline gap-2">
                                <div className="text-3xl font-black text-foreground">
                                    {carbsProgress}%
                                </div>
                                <span className="text-[10px] font-bold tracking-tighter text-yellow-400 uppercase">
                                    {carbsProgress >= 100
                                        ? t(
                                              'fitness.dashboard.status.completed',
                                          )
                                        : t('fitness.dashboard.status.normal')}
                                </span>
                            </div>
                            <div className="relative z-10 mt-4 h-1.5 w-full overflow-hidden rounded-full bg-background">
                                <div
                                    className="h-full rounded-full bg-sky-500 shadow-[0_0_8px_rgba(14,165,233,0.4)]"
                                    style={{ width: `${carbsProgress}%` }}
                                ></div>
                            </div>
                        </div>
                    </div>

                    <div className="flex flex-col gap-4 lg:col-span-2 lg:row-span-1 xl:col-span-1">
                        <div className="relative flex flex-1 flex-col justify-between overflow-hidden rounded-2xl border border-border bg-card p-6 shadow-lg">
                            <div className="relative z-10 flex items-center justify-between">
                                <span className="text-[11px] font-bold tracking-widest text-muted-foreground uppercase">
                                    {t('fitness.dashboard.fats')}
                                </span>
                                <span className="text-[11px] font-black text-yellow-400">
                                    {fatsToday} / {fatsGoal}g
                                </span>
                            </div>
                            <div className="relative z-10 mt-4 flex items-baseline gap-2">
                                <div className="text-3xl font-black text-foreground">
                                    {fatsProgress}%
                                </div>
                                <span className="text-[10px] font-bold tracking-tighter text-yellow-400 uppercase">
                                    {t('fitness.dashboard.status.normal')}
                                </span>
                            </div>
                            <div className="relative z-10 mt-4 h-1.5 w-full overflow-hidden rounded-full bg-background">
                                <div
                                    className="h-full rounded-full bg-yellow-500 shadow-[0_0_8px_rgba(234,179,8,0.4)]"
                                    style={{ width: `${fatsProgress}%` }}
                                ></div>
                            </div>
                        </div>
                    </div>

                    <div className="group relative overflow-hidden rounded-2xl border border-border bg-card shadow-xl lg:col-span-2 lg:row-span-2">
                        <div
                            className="absolute inset-0 z-0 bg-cover bg-center opacity-10 transition-transform duration-700 group-hover:scale-110"
                            style={{
                                backgroundImage:
                                    "url('https://images.unsplash.com/photo-1540206351-d6465b3ac5c1?auto=format&fit=crop&q=80')",
                            }}
                        ></div>
                        <div className="absolute inset-0 z-10 bg-gradient-to-t from-background via-background/60 to-transparent"></div>
                        <div className="relative z-20 flex h-full flex-col p-8">
                            <div className="mb-6 flex items-center justify-between">
                                <span className="flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-[10px] font-black tracking-widest text-primary uppercase">
                                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary"></span>
                                    {recentWorkouts[0]
                                        ? t('fitness.dashboard.lastSession')
                                        : t('fitness.dashboard.ready')}
                                </span>
                                <span className="text-xs font-bold text-muted-foreground">
                                    {recentWorkouts[0]
                                        ? new Date(
                                              recentWorkouts[0].started_at,
                                          ).toLocaleDateString(dateLocale)
                                        : '--'}
                                </span>
                            </div>
                            <h3 className="mb-2 text-3xl font-black text-foreground drop-shadow-sm">
                                {recentWorkouts[0]?.routine?.name ||
                                    t('fitness.dashboard.defaultRoutine')}
                            </h3>
                            <p className="mb-8 text-sm leading-relaxed font-semibold text-muted-foreground">
                                {recentWorkouts[0]
                                    ? t('fitness.dashboard.lastSessionDesc')
                                    : t('fitness.dashboard.firstRoutineDesc')}
                            </p>
                            <div className="mt-auto">
                                <Link
                                    href="/fitness/gym"
                                    className="group glow-primary-lg hover:glow-primary-lg flex w-full items-center justify-center gap-3 rounded-xl bg-primary py-4 text-center font-black text-primary-foreground transition-all hover:bg-primary/90 active:scale-[0.98]"
                                >
                                    {t('fitness.dashboard.trainNow')}
                                    <span className="material-symbols-outlined font-bold transition-transform group-hover:translate-x-1">
                                        arrow_forward
                                    </span>
                                </Link>
                            </div>
                        </div>
                    </div>

                    <div className="flex flex-col rounded-2xl border border-border bg-card p-6 shadow-xl lg:col-span-1">
                        <div className="mb-5 flex items-center justify-between">
                            <h3 className="text-sm font-black tracking-widest text-foreground uppercase">
                                {t('fitness.dashboard.inventory')}
                            </h3>
                            <div className="rounded-full border border-rose-500/20 bg-rose-500/10 px-2.5 py-1 text-[10px] font-black text-rose-500">
                                {t('fitness.dashboard.lowCount', {
                                    count: lowStockSupplements.length,
                                })}
                            </div>
                        </div>
                        <div className="flex flex-col gap-4">
                            {lowStockSupplements.length > 0 ? (
                                lowStockSupplements
                                    .slice(0, 3)
                                    .map((supp: any) => (
                                        <div
                                            key={supp.id}
                                            className="group flex flex-col gap-1.5"
                                        >
                                            <div className="flex items-center justify-between">
                                                <span className="text-sm font-bold text-foreground transition-colors group-hover:text-primary">
                                                    {supp.name}
                                                </span>
                                                <span className="text-[10px] font-black text-rose-400">
                                                    {t(
                                                        'fitness.dashboard.remainingStock',
                                                        {
                                                            count: supp.stock_quantity,
                                                        },
                                                    )}
                                                </span>
                                            </div>
                                            <div className="h-1.5 w-full rounded-full bg-background p-[1px]">
                                                <div
                                                    className="h-full rounded-full bg-rose-500"
                                                    style={{
                                                        width: `${Math.max(15, (supp.stock_quantity / supp.low_stock_threshold) * 50)}%`,
                                                    }}
                                                ></div>
                                            </div>
                                        </div>
                                    ))
                            ) : (
                                <div className="flex flex-col items-center justify-center py-6 text-center">
                                    <span className="material-symbols-outlined mb-2 text-4xl text-muted-foreground/30">
                                        check_circle
                                    </span>
                                    <p className="text-[11px] font-bold tracking-tight text-muted-foreground uppercase italic">
                                        {t('fitness.dashboard.allStocked')}
                                    </p>
                                </div>
                            )}
                        </div>
                    </div>

                    <Link
                        href="/freelance/dashboard"
                        className="group flex flex-col rounded-2xl border border-border bg-card p-6 shadow-xl transition-all hover:border-primary/50 lg:col-span-1"
                    >
                        <div className="mb-4 flex items-center justify-between">
                            <h3 className="text-sm font-black tracking-widest text-foreground uppercase transition-colors group-hover:text-primary">
                                Freelance
                            </h3>
                            <span className="material-symbols-outlined text-primary transition-transform group-hover:rotate-12">
                                work
                            </span>
                        </div>
                        <div className="flex flex-col gap-1">
                            <span className="text-2xl leading-none font-black tracking-widest text-foreground">
                                {t('fitness.dashboard.freelanceTag')}
                            </span>
                            <span className="text-[10px] font-bold tracking-tighter text-muted-foreground uppercase italic">
                                {t('fitness.dashboard.freelanceDesc')}
                            </span>
                        </div>
                        <div className="mt-auto flex items-center gap-2 pt-4 text-xs font-bold tracking-widest text-primary uppercase">
                            {t('fitness.dashboard.goToPanel')}
                            <span className="material-symbols-outlined text-xs">
                                arrow_forward
                            </span>
                        </div>
                    </Link>
                </div>
            </div>
        </>
    );
}
