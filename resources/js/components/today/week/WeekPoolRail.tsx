import type { WeekBoardDay, WeekPoolTask } from '@/types/today';
import WeekDragCard from './WeekDragCard';

interface Props {
    pool: WeekPoolTask[];
    overloaded: boolean;
    /** Días del tablero, para traducir `scheduled_dates` a etiquetas legibles. */
    days: WeekBoardDay[];
}

const POOL_TARGET = 7;

export default function WeekPoolRail({ pool, overloaded, days }: Props) {
    const labelByDate = new Map(days.map((day) => [day.date, day.label]));

    return (
        <aside
            aria-labelledby="week-pool-title"
            className="flex w-full shrink-0 flex-col gap-2.5 rounded-xl border border-border bg-card/40 p-3 xl:w-80"
        >
            <header className="flex items-baseline justify-between gap-2">
                <h2
                    id="week-pool-title"
                    className="text-[10px] font-black tracking-widest text-muted-foreground uppercase"
                >
                    Pool semanal
                </h2>
                <p
                    className="text-sm font-black text-foreground tabular-nums"
                    aria-label={`${pool.length} de ${POOL_TARGET} tareas en el pool`}
                >
                    {pool.length}{' '}
                    <span className="text-muted-foreground">
                        / {POOL_TARGET}
                    </span>
                </p>
            </header>

            <button
                type="button"
                disabled
                title="Buscador de tareas del pool"
                className="h-10 w-full cursor-not-allowed rounded-lg border border-dashed border-border text-xs font-black text-muted-foreground opacity-60"
            >
                Añadir tareas
            </button>

            {overloaded && (
                <p
                    role="status"
                    className="rounded-lg border border-primary/40 bg-primary/5 px-2 py-1.5 text-[11px] font-bold text-muted-foreground"
                >
                    El pool funciona con 5-7. ¿Sacamos alguna?
                </p>
            )}

            {pool.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border px-2 py-4 text-center text-[11px] text-muted-foreground">
                    No hay tareas en el pool.
                </p>
            ) : (
                <ul className="flex flex-col gap-1.5">
                    {pool.map((task) => {
                        const scheduledLabels = task.scheduled_dates
                            .map((date) => labelByDate.get(date))
                            .filter(
                                (label): label is string => label !== undefined,
                            );
                        const isScheduled = scheduledLabels.length > 0;

                        return (
                            <li key={task.id}>
                                <WeekDragCard
                                    title={task.title}
                                    project={task.project}
                                    badge={
                                        isScheduled ? 'Programada' : undefined
                                    }
                                    note={
                                        isScheduled
                                            ? scheduledLabels.join(' · ')
                                            : null
                                    }
                                />
                            </li>
                        );
                    })}
                </ul>
            )}
        </aside>
    );
}
