import { Head, router } from '@inertiajs/react';
import { useState } from 'react';
import DayItemDialog from '@/components/today/DayItemDialog';
import WeekPattern from '@/components/today/WeekPattern';
import WeekDayColumn from '@/components/today/week/WeekDayColumn';
import WeekHeader from '@/components/today/week/WeekHeader';
import type { WeekView } from '@/components/today/week/WeekHeader';
import WeekPoolRail from '@/components/today/week/WeekPoolRail';
import type { WeekBoardProps } from '@/types/today';

/**
 * /today/week — tablero lunes→domingo. `view` alterna entre el plan real
 * (ítems + previsiones) y la plantilla de reglas; `selectedDate` abre el alta
 * de un día concreto.
 */
export default function Week({
    week,
    days,
    pool,
    overloaded,
    filters,
    weekdays,
    rules,
}: WeekBoardProps) {
    const [view, setView] = useState<WeekView>('plan');
    const [selectedDate, setSelectedDate] = useState<string | null>(null);

    const selectedDay =
        selectedDate === null
            ? null
            : (days.find((day) => day.date === selectedDate) ?? null);

    const clearPoolFilters = () => {
        router.get(
            '/today/week',
            { cleared: 1 },
            { preserveState: true, replace: true },
        );
    };

    return (
        <>
            <Head title="Semana" />
            <div className="mx-auto flex w-full max-w-[1500px] flex-col gap-5 p-4 md:p-6">
                <WeekHeader week={week} view={view} onViewChange={setView} />

                {view === 'plan' ? (
                    <div className="flex flex-col gap-4 xl:flex-row xl:items-start">
                        <section
                            role="region"
                            aria-label="Tablero de la semana"
                            tabIndex={0}
                            className="min-w-0 flex-1 overflow-x-auto pb-1 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                        >
                            <div className="grid min-w-[980px] grid-cols-7 gap-2">
                                {days.map((day) => (
                                    <WeekDayColumn
                                        key={day.date}
                                        day={day}
                                        onAdd={setSelectedDate}
                                    />
                                ))}
                            </div>
                        </section>

                        <WeekPoolRail
                            pool={pool}
                            overloaded={overloaded}
                            days={days}
                            hasActiveFilters={Object.keys(filters).length > 0}
                            onClearFilters={clearPoolFilters}
                        />
                    </div>
                ) : (
                    <section
                        aria-labelledby="week-template-title"
                        className="flex flex-col gap-3"
                    >
                        <h2
                            id="week-template-title"
                            className="text-[10px] font-black tracking-widest text-muted-foreground uppercase"
                        >
                            Plantilla semanal
                        </h2>
                        <WeekPattern weekdays={weekdays} rules={rules} />
                    </section>
                )}

                {selectedDate !== null && (
                    <DayItemDialog
                        open
                        onOpenChange={(open) => {
                            if (!open) {
                                setSelectedDate(null);
                            }
                        }}
                        date={selectedDate}
                        items={selectedDay?.items ?? []}
                        item={null}
                        initialKind="task"
                        reloadOnly={['days', 'pool']}
                    />
                )}
            </div>
        </>
    );
}
