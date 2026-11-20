import { Head, router } from '@inertiajs/react';
import { useState } from 'react';
import WeekBoard from '@/components/today/week/WeekBoard';
import WeekDayDrawer from '@/components/today/week/WeekDayDrawer';
import WeekHeader from '@/components/today/week/WeekHeader';
import type { WeekView } from '@/components/today/week/WeekHeader';
import WeekPoolDrawer from '@/components/today/week/WeekPoolDrawer';
import { removeFromWeekPool } from '@/components/today/week/weekSchedule';
import WeekPattern from '@/components/today/WeekPattern';
import type { WeekBoardProps } from '@/types/today';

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
    const [view, setView] = useState<WeekView>('plan');
    const [openDate, setOpenDate] = useState<string | null>(null);
    const [poolDrawerOpen, setPoolDrawerOpen] = useState(false);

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
            <Head title="Semana" />
            <div className="mx-auto flex w-full max-w-[1500px] flex-col gap-5 p-4 md:p-6">
                <WeekHeader week={week} view={view} onViewChange={setView} />

                {view === 'plan' ? (
                    <WeekBoard
                        days={days}
                        pool={pool}
                        overloaded={overloaded}
                        hasActiveFilters={Object.keys(filters).length > 0}
                        onOpenDay={setOpenDate}
                        onClearFilters={clearPoolFilters}
                        onOpenPool={() => setPoolDrawerOpen(true)}
                        onRemoveTask={removeFromWeekPool}
                    />
                ) : (
                    <WeekPattern weekdays={weekdays} rules={rules} />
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
