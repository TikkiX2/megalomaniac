import { router } from '@inertiajs/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { TranslationKey } from '@/lib/i18n';
import { useTranslation } from '@/lib/i18n';
import type { WeekSummary } from '@/types/today';

export type WeekView = 'plan' | 'template';

interface Props {
    week: WeekSummary;
    view: WeekView;
    onViewChange: (view: WeekView) => void;
}

const NAV_BUTTON_CLASS =
    'flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-card text-foreground transition hover:border-primary/60 hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:transition-none';

const VIEW_OPTIONS: { value: WeekView; labelKey: TranslationKey }[] = [
    { value: 'plan', labelKey: 'today.weekHeader.viewPlan' },
    { value: 'template', labelKey: 'today.weekHeader.viewTemplate' },
];

/** Navega a una semana concreta; `null` vuelve a la semana actual (sin `?week`). */
function goToWeek(week: string | null): void {
    router.get('/today/week', week === null ? {} : { week }, {
        preserveState: true,
        replace: true,
        only: ['week', 'days', 'pool'],
    });
}

export default function WeekHeader({ week, view, onViewChange }: Props) {
    const { t } = useTranslation();

    return (
        <header className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex min-w-0 flex-col gap-0.5">
                <p className="text-[10px] font-black tracking-widest text-muted-foreground uppercase">
                    {t('today.common.week')}
                </p>
                <h1 className="text-lg font-black tracking-tight text-balance text-foreground sm:text-xl md:text-2xl">
                    {week.label}
                </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2">
                <nav
                    aria-label={t('today.weekHeader.navAria')}
                    className="flex items-center gap-1"
                >
                    <button
                        type="button"
                        onClick={() => goToWeek(week.previous)}
                        aria-label={t('today.weekHeader.previousWeekAria')}
                        className={NAV_BUTTON_CLASS}
                    >
                        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                        type="button"
                        onClick={() => goToWeek(null)}
                        disabled={week.is_current}
                        aria-label={t('today.weekHeader.currentWeekAria')}
                        className="h-11 rounded-lg border border-border bg-card px-4 text-xs font-black text-foreground transition hover:border-primary/60 hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:transition-none"
                    >
                        {t('today.common.today')}
                    </button>
                    <button
                        type="button"
                        onClick={() => goToWeek(week.next)}
                        aria-label={t('today.weekHeader.nextWeekAria')}
                        className={NAV_BUTTON_CLASS}
                    >
                        <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                </nav>

                <div
                    role="group"
                    aria-label={t('today.weekHeader.viewAria')}
                    className="flex items-center gap-1 rounded-lg border border-border bg-card p-1"
                >
                    {VIEW_OPTIONS.map((option) => (
                        <button
                            key={option.value}
                            type="button"
                            onClick={() => onViewChange(option.value)}
                            aria-pressed={view === option.value}
                            className={`h-11 rounded-md px-3 text-xs font-black transition focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none ${
                                view === option.value
                                    ? 'bg-primary text-primary-foreground'
                                    : 'text-muted-foreground hover:text-foreground'
                            }`}
                        >
                            {t(option.labelKey)}
                        </button>
                    ))}
                </div>
            </div>
        </header>
    );
}
