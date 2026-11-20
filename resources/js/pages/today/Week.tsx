import { Head, router } from '@inertiajs/react';
import { useState } from 'react';
import DayItemDialog from '@/components/today/DayItemDialog';
import WeekBoard from '@/components/today/week/WeekBoard';
import WeekHeader from '@/components/today/week/WeekHeader';
import type { WeekView } from '@/components/today/week/WeekHeader';
import WeekPoolDrawer from '@/components/today/week/WeekPoolDrawer';
import { removeFromWeekPool } from '@/components/today/week/weekSchedule';
import WeekPattern from '@/components/today/WeekPattern';
import type { WeekBoardProps } from '@/types/today';

/**
 * /today/week — tablero lunes→domingo. `view` alterna entre el plan real
 * (ítems + previsiones) y la plantilla de reglas; `selectedDate` abre el alta
 * de un día concreto. El drawer del pool concentra filtros, búsqueda y altas.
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
    const [view, setView] = useState<WeekView>('plan');
    const [selectedDate, setSelectedDate] = useState<string | null>(null);
    const [poolDrawerOpen, setPoolDrawerOpen] = useState(false);

    const selectedDay =
        selectedDate === null
            ? null
            : (days.find((day) => day.date === selectedDate) ?? null);

    // Limpiar filtros no debe devolver el tablero a la semana actual.
    const clearPoolFilters = () => {
        router.get(
            '/today/week',
            { cleared: 1, week: week.start },
            { preserveState: true, replace: true },
        );
    };

    return (
        <>
            <Head title="Semana" />
            <div className="mx-auto flex w-full max-w-[1500px] flex-col gap-5 p-4 md:p-6">
                <WeekHeader week={week} view={view} onViewChange={setView} />

                {view === 'plan' ? (
                    <WeekBoard
                        days={days}
                        pool={pool}
                        overloaded={overloaded}
                        hasActiveFilters={Object.keys(filters).length > 0}
                        onAdd={setSelectedDate}
                        onClearFilters={clearPoolFilters}
                        onOpenPool={() => setPoolDrawerOpen(true)}
                        onRemoveTask={removeFromWeekPool}
                    />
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
