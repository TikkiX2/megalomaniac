import { Head, router } from '@inertiajs/react';
import { useMemo, useState } from 'react';
import WeekBoard from '@/components/today/week/WeekBoard';
import WeekDayDrawer from '@/components/today/week/WeekDayDrawer';
import WeekHeader from '@/components/today/week/WeekHeader';
import type { WeekView } from '@/components/today/week/WeekHeader';
import WeekPoolDrawer from '@/components/today/week/WeekPoolDrawer';
import { removeFromWeekPool } from '@/components/today/week/weekSchedule';
import WeekPattern from '@/components/today/WeekPattern';
import type { TranslationKey, TranslationReplacements } from '@/lib/i18n';
import { useTranslation } from '@/lib/i18n';
import type { WeekBoardProps } from '@/types/today';

type Translate = (
    key: TranslationKey,
    replacements?: TranslationReplacements,
) => string;

const WEEKDAY_KEYS: TranslationKey[] = [
    'today.weekday.sunday',
    'today.weekday.monday',
    'today.weekday.tuesday',
    'today.weekday.wednesday',
    'today.weekday.thursday',
    'today.weekday.friday',
    'today.weekday.saturday',
];

const MONTH_KEYS: TranslationKey[] = [
    'today.month.jan',
    'today.month.feb',
    'today.month.mar',
    'today.month.apr',
    'today.month.may',
    'today.month.jun',
    'today.month.jul',
    'today.month.aug',
    'today.month.sep',
    'today.month.oct',
    'today.month.nov',
    'today.month.dec',
];

/** Conserva el formato del backend en español y usa el orden natural en inglés. */
function formatWeekLabel(
    start: string,
    end: string,
    t: Translate,
    locale: 'es' | 'en',
): string {
    const [startYear, startMonth, startDay] = start.split('-').map(Number);
    const [endYear, endMonth, endDay] = end.split('-').map(Number);
    const startMonthLabel = t(MONTH_KEYS[startMonth - 1]);
    const endMonthLabel = t(MONTH_KEYS[endMonth - 1]);

    if (locale === 'en') {
        return `${startMonthLabel} ${startDay}, ${startYear} – ${endMonthLabel} ${endDay}, ${endYear}`;
    }

    return `${startDay} ${startMonthLabel} ${startYear} – ${endDay} ${endMonthLabel} ${endYear}`;
}

/**
 * /today/week — tablero lunes→domingo. `view` alterna entre el plan real
 * (ítems + previsiones) y la plantilla de reglas; `openDate` abre el día
 * completo en un drawer. El drawer del pool concentra filtros, búsqueda y altas.
 */
export default function Week({
    week,
    days,
    pool,
    overloaded,
    candidates,
    projects,
    availableTags,
    filters,
    limit,
    hasMoreCandidates,
    weekdays,
    rules,
}: WeekBoardProps) {
    const { t, locale } = useTranslation();
    const [view, setView] = useState<WeekView>('plan');
    const [openDate, setOpenDate] = useState<string | null>(null);
    const [poolDrawerOpen, setPoolDrawerOpen] = useState(false);

    const weekdayLabel = (weekday: number) =>
        t(WEEKDAY_KEYS[weekday] ?? 'today.weekday.sunday');

    const localizedWeek = useMemo(
        () => ({
            ...week,
            label: formatWeekLabel(week.start, week.end, t, locale),
        }),
        [week, t, locale],
    );
    const localizedDays = useMemo(
        () =>
            days.map((day) => ({
                ...day,
                label: `${weekdayLabel(day.weekday)} ${Number(day.date.slice(8, 10))}`,
            })),
        // `weekdayLabel` solo depende de `t`.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [days, t],
    );
    const localizedWeekdays = useMemo(
        () =>
            weekdays.map((day) => ({
                ...day,
                label: weekdayLabel(day.weekday),
            })),
        // `weekdayLabel` solo depende de `t`.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [weekdays, t],
    );

    // El día se deriva de `days`: cada escritura del drawer refresca la
    // secuencia sin cerrarlo ni duplicar el ítem en estado local. El drawer es
    // modal, así que navegar de semana obliga a cerrarlo antes: `openDate`
    // nunca queda apuntando a una fecha fuera del tablero.
    const openDay =
        openDate === null
            ? null
            : (days.find((day) => day.date === openDate) ?? null);

    // Limpiar filtros no debe devolver el tablero a la semana actual.
    const clearPoolFilters = () => {
        router.get(
            '/today/week',
            { cleared: 1, week: week.start },
            { preserveState: true, replace: true },
        );
    };

    // El drawer se desmonta al cerrar: el foco vuelve al encabezado del día
    // (o al botón que lo abrió, si Radix ya lo restauró en la columna).
    const closeDay = () => {
        const date = openDate;
        setOpenDate(null);

        if (date === null) {
            return;
        }

        requestAnimationFrame(() => {
            document
                .querySelector<HTMLElement>(`[data-week-open-day="${date}"]`)
                ?.focus();
        });
    };

    return (
        <>
            <Head title={t('today.common.week')} />
            <div className="mx-auto flex w-full max-w-[1500px] flex-col gap-5 p-4 md:p-6">
                <WeekHeader
                    week={localizedWeek}
                    view={view}
                    onViewChange={setView}
                />

                {view === 'plan' ? (
                    <WeekBoard
                        days={localizedDays}
                        pool={pool}
                        overloaded={overloaded}
                        hasActiveFilters={Object.keys(filters).length > 0}
                        onOpenDay={setOpenDate}
                        onClearFilters={clearPoolFilters}
                        onOpenPool={() => setPoolDrawerOpen(true)}
                        onRemoveTask={removeFromWeekPool}
                    />
                ) : (
                    <WeekPattern weekdays={localizedWeekdays} rules={rules} />
                )}

                {openDay !== null && (
                    <WeekDayDrawer
                        day={openDay}
                        onOpenChange={(open) => {
                            if (!open) {
                                closeDay();
                            }
                        }}
                    />
                )}

                <WeekPoolDrawer
                    open={poolDrawerOpen}
                    onOpenChange={setPoolDrawerOpen}
                    weekStart={week.start}
                    pool={pool}
                    candidates={candidates}
                    projects={projects}
                    tags={availableTags}
                    filters={filters}
                    limit={limit}
                    hasMoreCandidates={hasMoreCandidates}
                />
            </div>
        </>
    );
}
